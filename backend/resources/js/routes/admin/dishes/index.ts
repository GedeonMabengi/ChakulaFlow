import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Http\Controllers\Admin\MenuController::store
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/admin/dishes',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::store
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::store
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::store
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::store
* @see app/Http/Controllers/Admin/MenuController.php:62
* @route '/admin/dishes'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Http\Controllers\Admin\MenuController::update
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
export const update = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/admin/dishes/{dish}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::update
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
update.url = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return update.definition.url
            .replace('{dish}', parsedArgs.dish.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::update
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
update.put = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::update
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
const updateForm = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::update
* @see app/Http/Controllers/Admin/MenuController.php:86
* @route '/admin/dishes/{dish}'
*/
updateForm.put = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

/**
* @see \App\Http\Controllers\Admin\MenuController::destroy
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
export const destroy = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/admin/dishes/{dish}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Http\Controllers\Admin\MenuController::destroy
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
destroy.url = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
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

    return destroy.definition.url
            .replace('{dish}', parsedArgs.dish.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\MenuController::destroy
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
destroy.delete = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::destroy
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
const destroyForm = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\MenuController::destroy
* @see app/Http/Controllers/Admin/MenuController.php:108
* @route '/admin/dishes/{dish}'
*/
destroyForm.delete = (args: { dish: number | { id: number } } | [dish: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const dishes = {
    store: Object.assign(store, store),
    update: Object.assign(update, update),
    destroy: Object.assign(destroy, destroy),
}

export default dishes