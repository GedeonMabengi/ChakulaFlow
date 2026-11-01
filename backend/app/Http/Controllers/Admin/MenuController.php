<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Dish;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MenuController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;

        $categories = Category::where('restaurant_id', $restaurantId)
            ->ordered()
            ->with(['dishes' => fn($q) => $q->ordered()])
            ->get();

        return Inertia::render('Admin/Menu', [
            'categories' => $categories,
        ]);
    }

    public function storeCategory(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:500',
            'icon' => 'nullable|string|max:50',
            'sort_order' => 'integer',
        ]);

        $validated['restaurant_id'] = auth()->user()->restaurant_id;
        Category::create($validated);

        return back()->with('success', 'Catégorie créée');
    }

    public function updateCategory(Request $request, Category $category)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:500',
            'icon' => 'nullable|string|max:50',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ]);

        $category->update($validated);
        return back()->with('success', 'Catégorie mise à jour');
    }

    public function destroyCategory(Category $category)
    {
        $category->delete();
        return back()->with('success', 'Catégorie supprimée');
    }

    public function storeDish(Request $request)
    {
        $validated = $request->validate([
            'category_id' => 'required|exists:categories,id',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'price' => 'required|numeric|min:0',
            'cost_price' => 'nullable|numeric|min:0',
            'preparation_time' => 'required|integer|min:1',
            'image' => 'nullable|image|max:2048',
            'is_available' => 'boolean',
            'allergens' => 'nullable|array',
        ]);

        $validated['restaurant_id'] = auth()->user()->restaurant_id;

        if ($request->hasFile('image')) {
            $validated['image_path'] = $request->file('image')->store('dishes', 'public');
        }

        Dish::create($validated);
        return back()->with('success', 'Plat ajouté');
    }

    public function updateDish(Request $request, Dish $dish)
    {
        $validated = $request->validate([
            'category_id' => 'required|exists:categories,id',
            'name' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'price' => 'required|numeric|min:0',
            'cost_price' => 'nullable|numeric|min:0',
            'preparation_time' => 'required|integer|min:1',
            'image' => 'nullable|image|max:2048',
            'is_available' => 'boolean',
            'allergens' => 'nullable|array',
        ]);

        if ($request->hasFile('image')) {
            $validated['image_path'] = $request->file('image')->store('dishes', 'public');
        }

        $dish->update($validated);
        return back()->with('success', 'Plat mis à jour');
    }

    public function destroyDish(Dish $dish)
    {
        $dish->delete();
        return back()->with('success', 'Plat supprimé');
    }
}
