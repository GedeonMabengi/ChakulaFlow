import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
export const stream = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: stream.url(args, options),
    method: 'get',
})

stream.definition = {
    methods: ["get","head"],
    url: '/api/orders/{orderNumber}/stream',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
stream.url = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return stream.definition.url
            .replace('{orderNumber}', parsedArgs.orderNumber.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
stream.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: stream.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
stream.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: stream.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
const streamForm = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: stream.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
streamForm.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: stream.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:13
* @route '/api/orders/{orderNumber}/stream'
*/
streamForm.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: stream.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

stream.form = streamForm

const order = {
    stream: Object.assign(stream, stream),
}

export default order