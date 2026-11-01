import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../wayfinder'
/**
* @see \App\Http\Controllers\Admin\MenuController::index
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/admin/menu',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::index
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::index
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::index
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::index
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::index
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::index
* @see app/Http/Controllers/Admin/MenuController.php:13
* @route '/admin/menu'
*/
indexForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

index.form = indexForm

/**
* @see \App\Http\Controllers\Admin\MenuController::storeCategory
* @see app/Http/Controllers/Admin/MenuController.php:27
* @route '/admin/categories'
*/
export const storeCategory = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: storeCategory.url(options),
    method: 'post',
})

storeCategory.definition = {
    methods: ["post"],
    url: '/admin/categories',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::storeCategory
* @see app/Http/Controllers/Admin/MenuController.php:27
* @route '/admin/categories'
*/
storeCategory.url = (options?: RouteQueryOptions) => {
    return storeCategory.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::storeCategory
* @see app/Http/Controllers/Admin/MenuController.php:27
* @route '/admin/categories'
*/
storeCategory.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: storeCategory.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::storeCategory
* @see app/Http/Controllers/Admin/MenuController.php:27
* @route '/admin/categories'
*/
const storeCategoryForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: storeCategory.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::storeCategory
* @see app/Http/Controllers/Admin/MenuController.php:27
* @route '/admin/categories'
*/
storeCategoryForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: storeCategory.url(options),
    method: 'post',
})

storeCategory.form = storeCategoryForm

/**
* @see \App\Http\Controllers\Admin\MenuController::updateCategory
* @see app/Http/Controllers/Admin/MenuController.php:42
* @route '/admin/categories/{category}'
*/
export const updateCategory = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: updateCategory.url(args, options),
    method: 'put',
})

updateCategory.definition = {
    methods: ["put"],
    url: '/admin/categories/{category}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::updateCategory
* @see app/Http/Controllers/Admin/MenuController.php:42
* @route '/admin/categories/{category}'
*/
updateCategory.url = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { category: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { category: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            category: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        category: typeof args.category === 'object'
        ? args.category.id
        : args.category,
    }

    return updateCategory.definition.url
            .replace('{category}', parsedArgs.category.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::updateCategory
* @see app/Http/Controllers/Admin/MenuController.php:42
* @route '/admin/categories/{category}'
*/
updateCategory.put = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: updateCategory.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::updateCategory
* @see app/Http/Controllers/Admin/MenuController.php:42
* @route '/admin/categories/{category}'
*/
const updateCategoryForm = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: updateCategory.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::updateCategory
* @see app/Http/Controllers/Admin/MenuController.php:42
* @route '/admin/categories/{category}'
*/
updateCategoryForm.put = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: updateCategory.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

updateCategory.form = updateCategoryForm

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyCategory
* @see app/Http/Controllers/Admin/MenuController.php:56
* @route '/admin/categories/{category}'
*/
export const destroyCategory = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroyCategory.url(args, options),
    method: 'delete',
})

destroyCategory.definition = {
    methods: ["delete"],
    url: '/admin/categories/{category}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyCategory
* @see app/Http/Controllers/Admin/MenuController.php:56
* @route '/admin/categories/{category}'
*/
destroyCategory.url = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { category: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { category: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            category: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        category: typeof args.category === 'object'
        ? args.category.id
        : args.category,
    }

    return destroyCategory.definition.url
            .replace('{category}', parsedArgs.category.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyCategory
* @see app/Http/Controllers/Admin/MenuController.php:56
* @route '/admin/categories/{category}'
*/
destroyCategory.delete = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroyCategory.url(args, options),
    method: 'delete',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyCategory
* @see app/Http/Controllers/Admin/MenuController.php:56
* @route '/admin/categories/{category}'
*/
const destroyCategoryForm = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyCategory.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyCategory
* @see app/Http/Controllers/Admin/MenuController.php:56
* @route '/admin/categories/{category}'
*/
destroyCategoryForm.delete = (args: { category: number | { id: number } } | [category: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyCategory.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroyCategory.form = destroyCategoryForm

/**
* @see \App\Http\Controllers\Admin\MenuController::storeDish
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
export const storeDish = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: storeDish.url(options),
    method: 'post',
})

storeDish.definition = {
    methods: ["post"],
    url: '/admin/dishes',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::storeDish
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
storeDish.url = (options?: RouteQueryOptions) => {
    return storeDish.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::storeDish
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
storeDish.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: storeDish.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::storeDish
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
const storeDishForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: storeDish.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::storeDish
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
storeDishForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: storeDish.url(options),
    method: 'post',
})

storeDish.form = storeDishForm

/**
* @see \App\Http\Controllers\Admin\MenuController::updateDish
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
export const updateDish = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: updateDish.url(args, options),
    method: 'put',
})

updateDish.definition = {
    methods: ["put"],
    url: '/admin/dishes/{dish}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::updateDish
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
updateDish.url = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { dish: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { dish: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            dish: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        dish: typeof args.dish === 'object'
        ? args.dish.id
        : args.dish,
    }

    return updateDish.definition.url
            .replace('{dish}', parsedArgs.dish.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::updateDish
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
updateDish.put = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: updateDish.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::updateDish
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
const updateDishForm = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: updateDish.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::updateDish
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
updateDishForm.put = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: updateDish.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

updateDish.form = updateDishForm

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyDish
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
export const destroyDish = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroyDish.url(args, options),
    method: 'delete',
})

destroyDish.definition = {
    methods: ["delete"],
    url: '/admin/dishes/{dish}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyDish
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
destroyDish.url = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { dish: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { dish: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            dish: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        dish: typeof args.dish === 'object'
        ? args.dish.id
        : args.dish,
    }

    return destroyDish.definition.url
            .replace('{dish}', parsedArgs.dish.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyDish
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
destroyDish.delete = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroyDish.url(args, options),
    method: 'delete',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyDish
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
const destroyDishForm = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyDish.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::destroyDish
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
destroyDishForm.delete = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroyDish.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroyDish.form = destroyDishForm

const MenuController = { index, storeCategory, updateCategory, destroyCategory, storeDish, updateDish, destroyDish }

export default MenuController