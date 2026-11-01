import { queryParams, type RouteQueryOptions, type RouteDefinition, type RouteFormDefinition, applyUrlDefaults } from './../../../wayfinder'
/**
* @see \App\Http\Controllers\Admin\TableController::store
* @see app/Http/Controllers/Admin/TableController.php:30
* @route '/admin/tables'
*/
export const store = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

store.definition = {
    methods: ["post"],
    url: '/admin/tables',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\Admin\TableController::store
* @see app/Http/Controllers/Admin/TableController.php:30
* @route '/admin/tables'
*/
store.url = (options?: RouteQueryOptions) => {
    return store.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\TableController::store
* @see app/Http/Controllers/Admin/TableController.php:30
* @route '/admin/tables'
*/
store.post = (options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: store.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\TableController::store
* @see app/Http/Controllers/Admin/TableController.php:30
* @route '/admin/tables'
*/
const storeForm = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\TableController::store
* @see app/Http/Controllers/Admin/TableController.php:30
* @route '/admin/tables'
*/
storeForm.post = (options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: store.url(options),
    method: 'post',
})

store.form = storeForm

/**
* @see \App\Http\Controllers\Admin\TableController::downloadAllQr
* @see app/Http/Controllers/Admin/TableController.php:86
* @route '/admin/tables/download-all-qr'
*/
export const downloadAllQr = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: downloadAllQr.url(options),
    method: 'get',
})

downloadAllQr.definition = {
    methods: ["get","head"],
    url: '/admin/tables/download-all-qr',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\TableController::downloadAllQr
* @see app/Http/Controllers/Admin/TableController.php:86
* @route '/admin/tables/download-all-qr'
*/
downloadAllQr.url = (options?: RouteQueryOptions) => {
    return downloadAllQr.definition.url + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\TableController::downloadAllQr
* @see app/Http/Controllers/Admin/TableController.php:86
* @route '/admin/tables/download-all-qr'
*/
downloadAllQr.get = (options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: downloadAllQr.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::downloadAllQr
* @see app/Http/Controllers/Admin/TableController.php:86
* @route '/admin/tables/download-all-qr'
*/
downloadAllQr.head = (options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: downloadAllQr.url(options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\TableController::downloadAllQr
* @see app/Http/Controllers/Admin/TableController.php:86
* @route '/admin/tables/download-all-qr'
*/
const downloadAllQrForm = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: downloadAllQr.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::downloadAllQr
* @see app/Http/Controllers/Admin/TableController.php:86
* @route '/admin/tables/download-all-qr'
*/
downloadAllQrForm.get = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: downloadAllQr.url(options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::downloadAllQr
* @see app/Http/Controllers/Admin/TableController.php:86
* @route '/admin/tables/download-all-qr'
*/
downloadAllQrForm.head = (options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: downloadAllQr.url({
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

downloadAllQr.form = downloadAllQrForm

/**
* @see \App\Http\Controllers\Admin\TableController::update
* @see app/Http/Controllers/Admin/TableController.php:45
* @route '/admin/tables/{table}'
*/
export const update = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

update.definition = {
    methods: ["put"],
    url: '/admin/tables/{table}',
} satisfies RouteDefinition<["put"]>

/**
* @see \App\Http\Controllers\Admin\TableController::update
* @see app/Http/Controllers/Admin/TableController.php:45
* @route '/admin/tables/{table}'
*/
update.url = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { table: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { table: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            table: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        table: typeof args.table === 'object'
        ? args.table.id
        : args.table,
    }

    return update.definition.url
            .replace('{table}', parsedArgs.table.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\TableController::update
* @see app/Http/Controllers/Admin/TableController.php:45
* @route '/admin/tables/{table}'
*/
update.put = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'put'> => ({
    url: update.url(args, options),
    method: 'put',
})

/**
* @see \App\Http\Controllers\Admin\TableController::update
* @see app/Http/Controllers/Admin/TableController.php:45
* @route '/admin/tables/{table}'
*/
const updateForm = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\TableController::update
* @see app/Http/Controllers/Admin/TableController.php:45
* @route '/admin/tables/{table}'
*/
updateForm.put = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: update.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'PUT',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

update.form = updateForm

/**
* @see \App\Http\Controllers\Admin\TableController::qr
* @see app/Http/Controllers/Admin/TableController.php:58
* @route '/admin/tables/{table}/qr'
*/
export const qr = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: qr.url(args, options),
    method: 'post',
})

qr.definition = {
    methods: ["post"],
    url: '/admin/tables/{table}/qr',
} satisfies RouteDefinition<["post"]>

/**
* @see \App\Http\Controllers\Admin\TableController::qr
* @see app/Http/Controllers/Admin/TableController.php:58
* @route '/admin/tables/{table}/qr'
*/
qr.url = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { table: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { table: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            table: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        table: typeof args.table === 'object'
        ? args.table.id
        : args.table,
    }

    return qr.definition.url
            .replace('{table}', parsedArgs.table.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\TableController::qr
* @see app/Http/Controllers/Admin/TableController.php:58
* @route '/admin/tables/{table}/qr'
*/
qr.post = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'post'> => ({
    url: qr.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\TableController::qr
* @see app/Http/Controllers/Admin/TableController.php:58
* @route '/admin/tables/{table}/qr'
*/
const qrForm = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: qr.url(args, options),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\TableController::qr
* @see app/Http/Controllers/Admin/TableController.php:58
* @route '/admin/tables/{table}/qr'
*/
qrForm.post = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: qr.url(args, options),
    method: 'post',
})

qr.form = qrForm

/**
* @see \App\Http\Controllers\Admin\TableController::downloadQr
* @see app/Http/Controllers/Admin/TableController.php:70
* @route '/admin/tables/{table}/download-qr'
*/
export const downloadQr = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: downloadQr.url(args, options),
    method: 'get',
})

downloadQr.definition = {
    methods: ["get","head"],
    url: '/admin/tables/{table}/download-qr',
} satisfies RouteDefinition<["get","head"]>

/**
* @see \App\Http\Controllers\Admin\TableController::downloadQr
* @see app/Http/Controllers/Admin/TableController.php:70
* @route '/admin/tables/{table}/download-qr'
*/
downloadQr.url = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { table: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { table: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            table: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        table: typeof args.table === 'object'
        ? args.table.id
        : args.table,
    }

    return downloadQr.definition.url
            .replace('{table}', parsedArgs.table.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\TableController::downloadQr
* @see app/Http/Controllers/Admin/TableController.php:70
* @route '/admin/tables/{table}/download-qr'
*/
downloadQr.get = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'get'> => ({
    url: downloadQr.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::downloadQr
* @see app/Http/Controllers/Admin/TableController.php:70
* @route '/admin/tables/{table}/download-qr'
*/
downloadQr.head = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'head'> => ({
    url: downloadQr.url(args, options),
    method: 'head',
})

/**
* @see \App\Http\Controllers\Admin\TableController::downloadQr
* @see app/Http/Controllers/Admin/TableController.php:70
* @route '/admin/tables/{table}/download-qr'
*/
const downloadQrForm = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: downloadQr.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::downloadQr
* @see app/Http/Controllers/Admin/TableController.php:70
* @route '/admin/tables/{table}/download-qr'
*/
downloadQrForm.get = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: downloadQr.url(args, options),
    method: 'get',
})

/**
* @see \App\Http\Controllers\Admin\TableController::downloadQr
* @see app/Http/Controllers/Admin/TableController.php:70
* @route '/admin/tables/{table}/download-qr'
*/
downloadQrForm.head = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'get'> => ({
    action: downloadQr.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'HEAD',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'get',
})

downloadQr.form = downloadQrForm

/**
* @see \App\Http\Controllers\Admin\TableController::destroy
* @see app/Http/Controllers/Admin/TableController.php:64
* @route '/admin/tables/{table}'
*/
export const destroy = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

destroy.definition = {
    methods: ["delete"],
    url: '/admin/tables/{table}',
} satisfies RouteDefinition<["delete"]>

/**
* @see \App\Http\Controllers\Admin\TableController::destroy
* @see app/Http/Controllers/Admin/TableController.php:64
* @route '/admin/tables/{table}'
*/
destroy.url = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions) => {
    if (typeof args === 'string' || typeof args === 'number') {
        args = { table: args }
    }

    if (typeof args === 'object' && !Array.isArray(args) && 'id' in args) {
        args = { table: args.id }
    }

    if (Array.isArray(args)) {
        args = {
            table: args[0],
        }
    }

    args = applyUrlDefaults(args)

    const parsedArgs = {
        table: typeof args.table === 'object'
        ? args.table.id
        : args.table,
    }

    return destroy.definition.url
            .replace('{table}', parsedArgs.table.toString())
            .replace(/\/+$/, '') + queryParams(options)
}

/**
* @see \App\Http\Controllers\Admin\TableController::destroy
* @see app/Http/Controllers/Admin/TableController.php:64
* @route '/admin/tables/{table}'
*/
destroy.delete = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteDefinition<'delete'> => ({
    url: destroy.url(args, options),
    method: 'delete',
})

/**
* @see \App\Http\Controllers\Admin\TableController::destroy
* @see app/Http/Controllers/Admin/TableController.php:64
* @route '/admin/tables/{table}'
*/
const destroyForm = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

/**
* @see \App\Http\Controllers\Admin\TableController::destroy
* @see app/Http/Controllers/Admin/TableController.php:64
* @route '/admin/tables/{table}'
*/
destroyForm.delete = (args: { table: number | { id: number } } | [table: number | { id: number } ] | number | { id: number }, options?: RouteQueryOptions): RouteFormDefinition<'post'> => ({
    action: destroy.url(args, {
        [options?.mergeQuery ? 'mergeQuery' : 'query']: {
            _method: 'DELETE',
            ...(options?.query ?? options?.mergeQuery ?? {}),
        }
    }),
    method: 'post',
})

destroy.form = destroyForm

const tables = {
    store: Object.assign(store, store),
    downloadAllQr: Object.assign(downloadAllQr, downloadAllQr),
    update: Object.assign(update, update),
    qr: Object.assign(qr, qr),
    downloadQr: Object.assign(downloadQr, downloadQr),
    destroy: Object.assign(destroy, destroy),
}

export default tables