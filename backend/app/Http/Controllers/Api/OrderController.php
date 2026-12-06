<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Models\Product;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    private const STAFF_STATUSES = ['new', 'contacting', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'];

    public function storeWeb(Request $request): JsonResponse
    {
        $data = $request->validate($this->orderRules());
        $order = DB::transaction(fn () => $this->createOrder($data, 'web'));

        return response()->json([
            'message' => 'Recibimos tu solicitud. La tienda te contactará para confirmar disponibilidad y entrega.',
            'order_number' => $order->order_number,
            'status' => $order->status,
        ], 201);
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'status' => ['nullable', Rule::in(self::STAFF_STATUSES)],
            'source' => ['nullable', Rule::in(['web', 'instagram', 'facebook', 'store'])],
            'search' => ['nullable', 'string', 'max:120'],
        ]);

        $orders = Order::query()
            ->with(['customer:id,name,email,phone', 'items:id,order_id,product_name,format,unit_price,quantity,line_total', 'assignee:id,name', 'notes.user:id,name'])
            ->when($filters['status'] ?? null, fn (Builder $query, string $status) => $query->where('status', $status))
            ->when($filters['source'] ?? null, fn (Builder $query, string $source) => $query->where('source', $source))
            ->when($filters['search'] ?? null, function (Builder $query, string $search): void {
                $query->where(fn (Builder $nested) => $nested
                    ->where('order_number', 'like', "%{$search}%")
                    ->orWhereHas('customer', fn (Builder $customer) => $customer
                        ->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('phone', 'like', "%{$search}%")));
            })
            ->latest()
            ->paginate(20);

        return response()->json($orders);
    }

    public function storeManual(Request $request): JsonResponse
    {
        $data = $request->validate($this->orderRules() + [
            'source' => ['required', Rule::in(['instagram', 'facebook', 'store'])],
        ]);
        $order = DB::transaction(fn () => $this->createOrder($data, $data['source'], $request->user()->id));

        return response()->json(['data' => $order->load(['customer', 'items', 'assignee'])], 201);
    }

    public function updateStatus(Request $request, Order $order): JsonResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(self::STAFF_STATUSES)],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);

        $transitions = [
            'new' => ['contacting', 'confirmed', 'cancelled'],
            'contacting' => ['confirmed', 'cancelled'],
            'confirmed' => ['preparing', 'cancelled'],
            'preparing' => ['ready', 'cancelled'],
            'ready' => ['delivered', 'cancelled'],
            'delivered' => [],
            'cancelled' => [],
        ];

        $isStatusChange = $data['status'] !== $order->status;
        abort_unless(! $isStatusChange || in_array($data['status'], $transitions[$order->status] ?? [], true), 422, 'Ese cambio no está permitido para el estado actual.');

        DB::transaction(function () use ($data, $order, $request, $isStatusChange): void {
            $oldStatus = $order->status;

            if ($isStatusChange && $data['status'] === 'confirmed') {
                $order->load('items');
                foreach ($order->items as $item) {
                    $product = Product::query()->lockForUpdate()->find($item->product_id);
                    abort_if(! $product || ! $product->is_active || $product->stock < $item->quantity, 422, "Ya no hay existencias suficientes para {$item->product_name}.");
                    $product->decrement('stock', $item->quantity);
                }
                $order->confirmed_at = now();
            }

            if ($isStatusChange && $data['status'] === 'cancelled' && in_array($oldStatus, ['confirmed', 'preparing', 'ready'], true)) {
                $order->load('items');
                foreach ($order->items as $item) {
                    if ($product = Product::withTrashed()->find($item->product_id)) {
                        $product->increment('stock', $item->quantity);
                    }
                }
            }

            if ($isStatusChange && $data['status'] === 'delivered') {
                $order->delivered_at = now();
            }

            $order->status = $data['status'];
            $order->assigned_to ??= $request->user()->id;
            $order->save();

            if ($isStatusChange) {
                OrderStatusHistory::create([
                    'order_id' => $order->id,
                    'user_id' => $request->user()->id,
                    'from_status' => $oldStatus,
                    'to_status' => $data['status'],
                ]);
            }

            if (! empty($data['note'])) {
                $order->notes()->create(['user_id' => $request->user()->id, 'note' => $data['note']]);
            }
        });

        return response()->json(['data' => $order->fresh()->load(['customer', 'items', 'assignee', 'notes.user'])]);
    }

    private function orderRules(): array
    {
        return [
            'customer.name' => ['required', 'string', 'max:120'],
            'customer.email' => ['nullable', 'required_without:customer.phone', 'email', 'max:180'],
            'customer.phone' => ['nullable', 'required_without:customer.email', 'string', 'max:30'],
            'items' => ['required', 'array', 'min:1', 'max:12'],
            'items.*.product_id' => ['required', 'integer', 'distinct', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:9'],
            'customer_note' => ['nullable', 'string', 'max:500'],
        ];
    }

    private function createOrder(array $data, string $source, ?int $assignedTo = null): Order
    {
        $productIds = collect($data['items'])->pluck('product_id')->all();
        $products = Product::query()->whereIn('id', $productIds)->where('is_active', true)->get()->keyBy('id');
        abort_if($products->count() !== count($productIds), 422, 'Uno o más productos ya no están disponibles.');

        foreach ($data['items'] as $item) {
            $product = $products->get($item['product_id']);
            abort_if($product->stock < $item['quantity'], 422, "No hay existencias suficientes para {$product->title}.");
        }

        $customerData = $data['customer'];
        $customer = Customer::query()->where(function (Builder $query) use ($customerData): void {
            if (! empty($customerData['email'])) {
                $query->orWhere('email', $customerData['email']);
            }
            if (! empty($customerData['phone'])) {
                $query->orWhere('phone', $customerData['phone']);
            }
        })->first();
        if ($customer) {
            $customer->update(array_filter($customerData, fn ($value) => $value !== null && $value !== ''));
        } else {
            $customer = Customer::create($customerData);
        }

        $total = collect($data['items'])->sum(fn ($item) => (float) $products->get($item['product_id'])->price * $item['quantity']);
        $order = Order::create([
            'customer_id' => $customer->id,
            'assigned_to' => $assignedTo,
            'source' => $source,
            'status' => 'new',
            'estimated_total' => $total,
            'customer_note' => $data['customer_note'] ?? null,
        ]);
        $order->update(['order_number' => 'SC-'.str_pad((string) $order->id, 6, '0', STR_PAD_LEFT)]);

        foreach ($data['items'] as $item) {
            $product = $products->get($item['product_id']);
            $order->items()->create([
                'product_id' => $product->id,
                'product_name' => $product->title,
                'format' => $product->format,
                'unit_price' => $product->price,
                'quantity' => $item['quantity'],
                'line_total' => (float) $product->price * $item['quantity'],
            ]);
        }

        $order->statusHistory()->create(['user_id' => $assignedTo, 'from_status' => null, 'to_status' => 'new']);

        return $order;
    }
}
