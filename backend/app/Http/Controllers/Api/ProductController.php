<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json([
            'data' => Product::query()->where('is_active', true)->orderBy('title')->get([
                'id', 'sku', 'title', 'artist', 'format', 'description', 'price', 'stock', 'cover_color',
            ]),
        ]);
    }

    public function staffIndex(): JsonResponse
    {
        return response()->json(['data' => Product::query()->orderBy('title')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        abort_unless($request->user()?->role === 'manager', 403, 'Solo el encargado puede administrar el catálogo.');

        $attributes = $request->validate([
            'sku' => ['required', 'string', 'max:40', 'unique:products,sku'],
            'title' => ['required', 'string', 'max:160'],
            'artist' => ['required', 'string', 'max:160'],
            'format' => ['required', Rule::in(['vinyl', 'cd', 'accessory'])],
            'description' => ['nullable', 'string', 'max:2000'],
            'price' => ['required', 'numeric', 'min:0', 'max:99999999.99'],
            'stock' => ['required', 'integer', 'min:0', 'max:100000'],
            'cover_color' => ['nullable', Rule::in(['plum', 'citrus', 'ocean', 'coral', 'stone', 'amber'])],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        return response()->json(['data' => Product::create($attributes)], 201);
    }

    public function update(Request $request, Product $product): JsonResponse
    {
        abort_unless($request->user()?->role === 'manager', 403, 'Solo el encargado puede administrar el catálogo.');

        $attributes = $request->validate([
            'sku' => ['sometimes', 'required', 'string', 'max:40', Rule::unique('products', 'sku')->ignore($product->id)],
            'title' => ['sometimes', 'required', 'string', 'max:160'],
            'artist' => ['sometimes', 'required', 'string', 'max:160'],
            'format' => ['sometimes', 'required', Rule::in(['vinyl', 'cd', 'accessory'])],
            'description' => ['nullable', 'string', 'max:2000'],
            'price' => ['sometimes', 'required', 'numeric', 'min:0', 'max:99999999.99'],
            'stock' => ['sometimes', 'required', 'integer', 'min:0', 'max:100000'],
            'cover_color' => ['nullable', Rule::in(['plum', 'citrus', 'ocean', 'coral', 'stone', 'amber'])],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        $product->update($attributes);

        return response()->json(['data' => $product->refresh()]);
    }

    public function destroy(Request $request, Product $product): JsonResponse
    {
        abort_unless($request->user()?->role === 'manager', 403, 'Solo el encargado puede administrar el catálogo.');
        $product->update(['is_active' => false]);
        $product->delete();

        return response()->json(['message' => 'Producto retirado del catálogo.']);
    }
}
