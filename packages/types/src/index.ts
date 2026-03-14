export interface TenantScoped {
  id?: string
  tenant_id: string
}

export interface TenantDTO extends TenantScoped {
  name: string
  slug: string
}

export interface StoreDTO extends TenantScoped {
  id: string
  name: string
  address?: string
  category?: string
}

export interface ReviewDTO extends TenantScoped {
  id: string
  storeId: string
  authorName: string
  rating: number
  body: string
}

export interface PopularTimeDTO extends TenantScoped {
  id: string
  storeId: string
  dayOfWeek: number
  hour: number
  occupancyPercent: number
}

export interface MenuDTO extends TenantScoped {
  id: string
  storeId: string
  title: string
  description?: string
  price: number
  currency: string
}

export interface AppUserDTO extends TenantScoped {
  id: string
  email: string
  role: 'admin' | 'editor'
}

