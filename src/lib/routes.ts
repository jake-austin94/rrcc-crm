// The site is a static export, so detail pages can't use /leads/<id> paths.
// They take the id as a query string instead.
export const leadHref        = (id: string) => `/leads/view?id=${id}`
export const leadEditHref    = (id: string) => `/leads/edit?id=${id}`
export const quoteHref       = (id: string) => `/quotes/view?id=${id}`
export const invoiceHref     = (id: string) => `/invoices/view?id=${id}`
export const quoteEditHref    = (id: string) => `/quotes/edit?id=${id}`
