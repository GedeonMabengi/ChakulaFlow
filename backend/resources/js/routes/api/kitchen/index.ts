import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../../wayfinder'
/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
export const stream = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: stream.url(options),
    method: 'get',
})

stream.definition = {
    methods: ["get","head"],
    url: '/api/kitchen/stream',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
stream.url = (options?: RouteQueryOptions) => {
    return stream.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
stream.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: stream.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
stream.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: stream.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
const streamForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: stream.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
streamForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: stream.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Api\SseController::stream
* @see app/Http/Controllers/Api/SseController.php:62
* @route '/api/kitchen/stream'
*/
streamForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: stream.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

stream.form = streamForm

const kitchen = {
    stream: Object.assign(stream, stream),
}

export default kitchen