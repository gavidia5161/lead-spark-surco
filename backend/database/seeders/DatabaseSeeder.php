<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $products = [
            ['sku' => 'SUR-VNL-001', 'title' => 'Noche en la ciudad', 'artist' => 'Luz de Medianoche', 'format' => 'vinyl', 'description' => 'Una edición para escuchar de principio a fin.', 'price' => 32, 'stock' => 4, 'cover_color' => 'plum'],
            ['sku' => 'SUR-CD-002', 'title' => 'Frecuencia Tropical', 'artist' => 'Los Navegantes', 'format' => 'cd', 'description' => 'Edición remasterizada en CD.', 'price' => 14, 'stock' => 8, 'cover_color' => 'citrus'],
            ['sku' => 'SUR-VNL-003', 'title' => 'Ritual de domingo', 'artist' => 'Selva Eléctrica', 'format' => 'vinyl', 'description' => 'Prensa limitada en vinilo.', 'price' => 38, 'stock' => 2, 'cover_color' => 'ocean'],
            ['sku' => 'SUR-CD-004', 'title' => 'Lado B: Sesiones', 'artist' => 'Marea Roja', 'format' => 'cd', 'description' => 'Grabaciones seleccionadas de la colección.', 'price' => 12, 'stock' => 6, 'cover_color' => 'coral'],
            ['sku' => 'SUR-ACC-005', 'title' => 'Aguja universal', 'artist' => 'Audio / accesorios', 'format' => 'accessory', 'description' => 'Accesorio para el cuidado de tu colección.', 'price' => 18, 'stock' => 3, 'cover_color' => 'stone'],
            ['sku' => 'SUR-VNL-006', 'title' => 'Círculo de luz', 'artist' => 'Casa Solar', 'format' => 'vinyl', 'description' => 'Nueva edición seleccionada por Surco.', 'price' => 35, 'stock' => 5, 'cover_color' => 'amber'],
        ];

        foreach ($products as $product) {
            Product::updateOrCreate(['sku' => $product['sku']], $product + ['is_active' => true]);
        }

        if (app()->environment('local', 'testing') && filled(env('DEMO_STAFF_PASSWORD'))) {
            User::updateOrCreate(
                ['email' => env('DEMO_STAFF_EMAIL', 'manager@surco.local')],
                [
                    'name' => 'Encargado Surco',
                    'password' => env('DEMO_STAFF_PASSWORD'),
                    'role' => 'manager',
                ],
            );
        }
    }
}
