import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import items from './items'
/**
* @see \App\Http\Controllers\Kitchen\DashboardController::dashboard
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
export const dashboard = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: dashboard.url(options),
    method: 'get',
})

dashboard.definition = {
    methods: ["get","head"],
    url: '/kitchen',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::dashboard
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
dashboard.url = (options?: RouteQueryOptions) => {
    return dashboard.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::dashboard
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
dashboard.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::dashboard
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
dashboard.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: dashboard.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::dashboard
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
const dashboardForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::dashboard
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
dashboardForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Kitchen\DashboardController::dashboard
* @see app/Http/Controllers/Kitchen/DashboardController.php:12
* @route '/kitchen'
*/
dashboardForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: dashboard.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

dashboard.form = dashboardForm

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

const kitchen = {
    dashboard: Object.assign(dashboard, dashboard),
    history: Object.assign(history, history),
    items: Object.assign(items, items),
}

export default kitchen