import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../wayfinder'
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

/**
* @see \App\Http\Controllers\Client\OrderController::store
* @see app/Http/Controllers/Client/OrderController.php:26
* @route '/menu/{token}/order'
*/
export const store = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(args, options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/menu/{token}/order',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\Client\OrderController::store
* @see app/Http/Controllers/Client/OrderController.php:26
* @route '/menu/{token}/order'
*/
store.url = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return store.definition.url
            .replace('{token}', parsedArgs.token.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\OrderController::store
* @see app/Http/Controllers/Client/OrderController.php:26
* @route '/menu/{token}/order'
*/
store.post = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Client\OrderController::store
* @see app/Http/Controllers/Client/OrderController.php:26
* @route '/menu/{token}/order'
*/
const storeForm = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Client\OrderController::store
* @see app/Http/Controllers/Client/OrderController.php:26
* @route '/menu/{token}/order'
*/
storeForm.post = (args: { token: string | number } | [token: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(args, options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Http\Controllers\Client\OrderController::track
* @see app/Http/Controllers/Client/OrderController.php:68
* @route '/order/{orderNumber}'
*/
export const track = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: track.url(args, options),
    method: 'get',
})

track.definition = {
    methods: ["get","head"],
    url: '/order/{orderNumber}',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Client\OrderController::track
* @see app/Http/Controllers/Client/OrderController.php:68
* @route '/order/{orderNumber}'
*/
track.url = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return track.definition.url
            .replace('{orderNumber}', parsedArgs.orderNumber.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\OrderController::track
* @see app/Http/Controllers/Client/OrderController.php:68
* @route '/order/{orderNumber}'
*/
track.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: track.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::track
* @see app/Http/Controllers/Client/OrderController.php:68
* @route '/order/{orderNumber}'
*/
track.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: track.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Client\OrderController::track
* @see app/Http/Controllers/Client/OrderController.php:68
* @route '/order/{orderNumber}'
*/
const trackForm = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: track.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::track
* @see app/Http/Controllers/Client/OrderController.php:68
* @route '/order/{orderNumber}'
*/
trackForm.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: track.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::track
* @see app/Http/Controllers/Client/OrderController.php:68
* @route '/order/{orderNumber}'
*/
trackForm.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: track.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

track.form = trackForm

/**
* @see \App\Http\Controllers\Client\OrderController::payment
* @see app/Http/Controllers/Client/OrderController.php:79
* @route '/order/{orderNumber}/payment'
*/
export const payment = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: payment.url(args, options),
    method: 'get',
})

payment.definition = {
    methods: ["get","head"],
    url: '/order/{orderNumber}/payment',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Client\OrderController::payment
* @see app/Http/Controllers/Client/OrderController.php:79
* @route '/order/{orderNumber}/payment'
*/
payment.url = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return payment.definition.url
            .replace('{orderNumber}', parsedArgs.orderNumber.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\OrderController::payment
* @see app/Http/Controllers/Client/OrderController.php:79
* @route '/order/{orderNumber}/payment'
*/
payment.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: payment.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::payment
* @see app/Http/Controllers/Client/OrderController.php:79
* @route '/order/{orderNumber}/payment'
*/
payment.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: payment.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Client\OrderController::payment
* @see app/Http/Controllers/Client/OrderController.php:79
* @route '/order/{orderNumber}/payment'
*/
const paymentForm = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: payment.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::payment
* @see app/Http/Controllers/Client/OrderController.php:79
* @route '/order/{orderNumber}/payment'
*/
paymentForm.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: payment.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::payment
* @see app/Http/Controllers/Client/OrderController.php:79
* @route '/order/{orderNumber}/payment'
*/
paymentForm.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: payment.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

payment.form = paymentForm

/**
* @see \App\Http\Controllers\Client\OrderController::invoice
* @see app/Http/Controllers/Client/OrderController.php:90
* @route '/order/{orderNumber}/invoice'
*/
export const invoice = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: invoice.url(args, options),
    method: 'get',
})

invoice.definition = {
    methods: ["get","head"],
    url: '/order/{orderNumber}/invoice',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Client\OrderController::invoice
* @see app/Http/Controllers/Client/OrderController.php:90
* @route '/order/{orderNumber}/invoice'
*/
invoice.url = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions) => {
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

    return invoice.definition.url
            .replace('{orderNumber}', parsedArgs.orderNumber.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Client\OrderController::invoice
* @see app/Http/Controllers/Client/OrderController.php:90
* @route '/order/{orderNumber}/invoice'
*/
invoice.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: invoice.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::invoice
* @see app/Http/Controllers/Client/OrderController.php:90
* @route '/order/{orderNumber}/invoice'
*/
invoice.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: invoice.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Client\OrderController::invoice
* @see app/Http/Controllers/Client/OrderController.php:90
* @route '/order/{orderNumber}/invoice'
*/
const invoiceForm = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: invoice.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::invoice
* @see app/Http/Controllers/Client/OrderController.php:90
* @route '/order/{orderNumber}/invoice'
*/
invoiceForm.get = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: invoice.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Client\OrderController::invoice
* @see app/Http/Controllers/Client/OrderController.php:90
* @route '/order/{orderNumber}/invoice'
*/
invoiceForm.head = (args: { orderNumber: string | number } | [orderNumber: string | number ] | string | number, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: invoice.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

invoice.form = invoiceForm

const OrderController = { cart, store, track, payment, invoice }

export default OrderController