import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../../../wayfinder'
/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::index
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
export const index = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

index.definition = {
    methods: ["get","head"],
    url: '/superadmin/licenses',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::index
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
index.url = (options?: RouteQueryOptions) => {
    return index.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::index
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
index.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::index
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
index.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: index.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::index
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
const indexForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::index
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
*/
indexForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: index.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::index
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:13
* @route '/superadmin/licenses'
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
* @see \App\Http\Controllers\SuperAdmin\LicenseController::store
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:24
* @route '/superadmin/licenses'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/superadmin/licenses',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::store
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:24
* @route '/superadmin/licenses'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::store
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:24
* @route '/superadmin/licenses'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::store
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:24
* @route '/superadmin/licenses'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::store
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:24
* @route '/superadmin/licenses'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::update
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:40
* @route '/superadmin/licenses/{license}'
*/
export const update = (args: { license: number | { id: number } } | [license: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/superadmin/licenses/{license}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::update
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:40
* @route '/superadmin/licenses/{license}'
*/
update.url = (args: { license: number | { id: number } } | [license: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { license: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { license: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            license: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        license: typeof args.license === 'object'
        ? args.license.id
        : args.license,
    }

    return update.definition.url
            .replace('{license}', parsedArgs.license.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::update
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:40
* @route '/superadmin/licenses/{license}'
*/
update.put = (args: { license: number | { id: number } } | [license: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::update
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:40
* @route '/superadmin/licenses/{license}'
*/
const updateForm = (args: { license: number | { id: number } } | [license: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\SuperAdmin\LicenseController::update
* @see app/Http/Controllers/SuperAdmin/LicenseController.php:40
* @route '/superadmin/licenses/{license}'
*/
updateForm.put = (args: { license: number | { id: number } } | [license: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

const LicenseController = { index, store, update }

export default LicenseController