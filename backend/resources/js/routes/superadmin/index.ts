import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition } from './../../wayfinder'
import licenses3ba7e2 from './licenses'
/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::licenses
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
export const licenses = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: licenses.url(options),
    method: 'get',
})

licenses.definition = {
    methods: ["get","head"],
    url: '/superadmin/licenses',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::licenses
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
licenses.url = (options?: RouteQueryOptions) => {
    return licenses.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::licenses
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
licenses.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: licenses.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::licenses
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
licenses.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: licenses.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::licenses
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
const licensesForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: licenses.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::licenses
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
licensesForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: licenses.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::licenses
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
licensesForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: licenses.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

licenses.form = licensesForm

const superadmin = {
    licenses: Object.assign(licenses, licenses3ba7e2),
}

export default superadmin