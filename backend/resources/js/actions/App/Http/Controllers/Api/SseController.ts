import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../wayfinder'
/**
* @see \App\Http\Controllers\Api\SseController::orderStream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
export const orderStream = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: orderStream.url(args, options),
    method: 'get',
})

orderStream.definition = {
    methods: ["get","head"],
    url: '/api/orders/{orderNumber}/stream',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Api\SseController::orderStream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
orderStream.url = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { orderNumber: args }
    }

    if (Array.isArray(args)) {
        args = {
            orderNumber: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        orderNumber: args.orderNumber,
    }

    return orderStream.definition.url
            .replace('{orderNumber}', parsedArgs.orderNumber.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Api\SseController::orderStream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
orderStream.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: orderStream.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::orderStream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
orderStream.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: orderStream.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Api\SseController::orderStream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
const orderStreamForm = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: orderStream.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::orderStream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
orderStreamForm.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: orderStream.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::orderStream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
orderStreamForm.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: orderStream.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

orderStream.form = orderStreamForm

/**
* @see \App\Http\Controllers\Api\SseController::kitchenStream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
export const kitchenStream = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: kitchenStream.url(options),
    method: 'get',
})

kitchenStream.definition = {
    methods: ["get","head"],
    url: '/api/kitchen/stream',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Api\SseController::kitchenStream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
kitchenStream.url = (options?: RouteQueryOptions) => {
    return kitchenStream.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Api\SseController::kitchenStream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
kitchenStream.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: kitchenStream.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::kitchenStream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
kitchenStream.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: kitchenStream.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Api\SseController::kitchenStream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
const kitchenStreamForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: kitchenStream.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::kitchenStream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
kitchenStreamForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: kitchenStream.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::kitchenStream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
kitchenStreamForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: kitchenStream.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

kitchenStream.form = kitchenStreamForm

const SseController = { orderStream, kitchenStream }

export default SseController