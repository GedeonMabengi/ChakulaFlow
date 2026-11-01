import order from './order'
import kitchen from './kitchen'

const api = {
    order: Object.assign(order, order),
    kitchen: Object.assign(kitchen, kitchen),
}

export default api