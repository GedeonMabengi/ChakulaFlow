import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../wayfinder'
/**
* @see \App\Http\Controllers\Kitchen\DashboardController::index
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/kitchen',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::index
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::index
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::index
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::index
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::index
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::index
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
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
* @see \App\Http\Controllers\Kitchen\DashboardController::history
* @see app/Http/Controllers/Kitchen/DashboardController.php:27
* @route '/kitchen/history'
*/
export const history = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: history.url(options),
    method: 'get',
})

history.definition = {
    methods: ["get","head"],
    url: '/kitchen/history',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::history
* @see app/Http/Controllers/Kitchen/DashboardController.php:27
* @route '/kitchen/history'
*/
history.url = (options?: RouteQueryOptions) => {
    return history.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::history
* @see app/Http/Controllers/Kitchen/DashboardController.php:27
* @route '/kitchen/history'
*/
history.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: history.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::history
* @see app/Http/Controllers/Kitchen/DashboardController.php:27
* @route '/kitchen/history'
*/
history.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: history.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::history
* @see app/Http/Controllers/Kitchen/DashboardController.php:27
* @route '/kitchen/history'
*/
const historyForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: history.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::history
* @see app/Http/Controllers/Kitchen/DashboardController.php:27
* @route '/kitchen/history'
*/
historyForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: history.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::history
* @see app/Http/Controllers/Kitchen/DashboardController.php:27
* @route '/kitchen/history'
*/
historyForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: history.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

history.form = historyForm

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::updateItem
* @see app/Http/Controllers/Kitchen/DashboardController.php:41
* @route '/kitchen/items/{orderItem}'
*/
export const updateItem = (args: { orderItem: number | { id: number } } | [orderItem: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: updateItem.url(args, options),
    method: 'put',
})

updateItem.definition = {
    methods: ["put"],
    url: '/kitchen/items/{orderItem}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::updateItem
* @see app/Http/Controllers/Kitchen/DashboardController.php:41
* @route '/kitchen/items/{orderItem}'
*/
updateItem.url = (args: { orderItem: number | { id: number } } | [orderItem: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { orderItem: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { orderItem: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            orderItem: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        orderItem: typeof args.orderItem === 'object'
        ? args.orderItem.id
        : args.orderItem,
    }

    return updateItem.definition.url
            .replace('{orderItem}', parsedArgs.orderItem.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::updateItem
* @see app/Http/Controllers/Kitchen/DashboardController.php:41
* @route '/kitchen/items/{orderItem}'
*/
updateItem.put = (args: { orderItem: number | { id: number } } | [orderItem: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: updateItem.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::updateItem
* @see app/Http/Controllers/Kitchen/DashboardController.php:41
* @route '/kitchen/items/{orderItem}'
*/
const updateItemForm = (args: { orderItem: number | { id: number } } | [orderItem: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: updateItem.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::updateItem
* @see app/Http/Controllers/Kitchen/DashboardController.php:41
* @route '/kitchen/items/{orderItem}'
*/
updateItemForm.put = (args: { orderItem: number | { id: number } } | [orderItem: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: updateItem.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

updateItem.form = updateItemForm

const DashboardController = { index, history, updateItem }

export default DashboardController