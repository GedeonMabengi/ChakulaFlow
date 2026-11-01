import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../wayfinder'
/**
* @see \App\Http\Controllers\Client\MenuController::index
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
export const index = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(args, options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/menu/{token}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Client\MenuController::index
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
index.url = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { token: args }
    }

    if (Array.isArray(args)) {
        args = {
            token: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        token: args.token,
    }

    return index.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\MenuController::index
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
index.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::index
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
index.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Client\MenuController::index
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
const indexForm = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::index
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
indexForm.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::index
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
indexForm.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

index.form = indexForm

/**
* @see \App\Http\Controllers\Client\MenuController::show
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
export const show = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

show.definition = {
    methods: ["get","head"],
    url: '/menu/{token}/dish/{dish}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Client\MenuController::show
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
show.url = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions) => {
    if (Array.isArray(args)) {
        args = {
            token: args[0],
            dish: args[1],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        token: args.token,
        dish: typeof args.dish === 'object'
        ? args.dish.id
        : args.dish,
    }

    return show.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace('{dish}', parsedArgs.dish.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\MenuController::show
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
show.get = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::show
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
show.head = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: show.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Client\MenuController::show
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
const showForm = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::show
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
showForm.get = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::show
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
showForm.head = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: show.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

show.form = showForm

const MenuController = { index, show }

export default MenuController