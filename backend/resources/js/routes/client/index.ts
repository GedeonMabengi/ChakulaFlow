import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../wayfinder'
import order from './order'
/**
* @see \App\Http\Controllers\Client\MenuController::menu
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
export const menu = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: menu.url(args, options),
    method: 'get',
})

menu.definition = {
    methods: ["get","head"],
    url: '/menu/{token}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Client\MenuController::menu
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
menu.url = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return menu.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\MenuController::menu
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
menu.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: menu.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::menu
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
menu.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: menu.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Client\MenuController::menu
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
const menuForm = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: menu.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::menu
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
menuForm.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: menu.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::menu
* @see app/Http/Controllers/Client/MenuController.php:15
* @route '/menu/{token}'
*/
menuForm.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: menu.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

menu.form = menuForm

/**
* @see \App\Http\Controllers\Client\MenuController::dish
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
export const dish = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: dish.url(args, options),
    method: 'get',
})

dish.definition = {
    methods: ["get","head"],
    url: '/menu/{token}/dish/{dish}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Client\MenuController::dish
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
dish.url = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions) => {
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

    return dish.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace('{dish}', parsedArgs.dish.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\MenuController::dish
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
dish.get = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: dish.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::dish
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
dish.head = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: dish.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Client\MenuController::dish
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
const dishForm = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dish.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::dish
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
dishForm.get = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dish.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\MenuController::dish
* @see app/Http/Controllers/Client/MenuController.php:37
* @route '/menu/{token}/dish/{dish}'
*/
dishForm.head = (args: { token: string | number, dish: number | { id: number } } | [token: string | number, dish: number | { id: number } ], options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dish.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

dish.form = dishForm

/**
* @see \App\Http\Controllers\Client\OrderController::cart
* @see app/Http/Controllers/Client/OrderController.php:15
* @route '/menu/{token}/cart'
*/
export const cart = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: cart.url(args, options),
    method: 'get',
})

cart.definition = {
    methods: ["get","head"],
    url: '/menu/{token}/cart',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Client\OrderController::cart
* @see app/Http/Controllers/Client/OrderController.php:15
* @route '/menu/{token}/cart'
*/
cart.url = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return cart.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\OrderController::cart
* @see app/Http/Controllers/Client/OrderController.php:15
* @route '/menu/{token}/cart'
*/
cart.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: cart.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::cart
* @see app/Http/Controllers/Client/OrderController.php:15
* @route '/menu/{token}/cart'
*/
cart.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: cart.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Client\OrderController::cart
* @see app/Http/Controllers/Client/OrderController.php:15
* @route '/menu/{token}/cart'
*/
const cartForm = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: cart.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::cart
* @see app/Http/Controllers/Client/OrderController.php:15
* @route '/menu/{token}/cart'
*/
cartForm.get = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: cart.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::cart
* @see app/Http/Controllers/Client/OrderController.php:15
* @route '/menu/{token}/cart'
*/
cartForm.head = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: cart.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

cart.form = cartForm

const client = {
    menu: Object.assign(menu, menu),
    dish: Object.assign(dish, dish),
    cart: Object.assign(cart, cart),
    order: Object.assign(order, order),
}

export default client