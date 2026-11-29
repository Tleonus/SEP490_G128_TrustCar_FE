import { describe, expect, it } from 'vitest'
import { buildCatalogRequest, readCatalogFilters, readFilterForm, writeCatalogParams } from './catalogQuery'

function catalogRequest(query) {
  return buildCatalogRequest(readCatalogFilters(new URLSearchParams(query)))
}

describe('KAN-32 catalog filters', () => {
  it('sends canonical API parameters and comma-separated selections from the URL', () => {
    expect(catalogRequest({
      make: 'Toyota, Honda, Toyota', model: 'Camry, Civic', bodyType: 'sedan,suv',
      fuelType: 'HYBRID,GASOLINE', transmission: 'AUTOMATIC,MANUAL', color: 'Trắng',
      minPrice: '350000000', maxPrice: '850000000', minYear: '2019', maxYear: '2023',
      maxMileage: '42000', search: ' TC-2023-0012 ', sort: 'price_asc', page: '2',
    })).toEqual({
      make: 'TOYOTA,HONDA', model: 'Camry,Civic', bodyType: 'SEDAN,SUV',
      fuelType: 'HYBRID,GASOLINE', transmission: 'AUTOMATIC,MANUAL', color: 'Trắng',
      minPrice: '350000000', maxPrice: '850000000', minYear: '2019', maxYear: '2023',
      maxMileage: '42000', search: 'TC-2023-0012', sortBy: 'price_asc', page: 2, limit: 9,
    })
  })

  it('keeps legacy links and smart search compatible with the new API parameters', () => {
    expect(catalogRequest({
      search: 'Mazda CX-5 dưới 800 triệu', brand: 'Honda', priceMin: '0', yearMin: '2018', mileageMax: '0',
    })).toMatchObject({
      make: 'HONDA', search: 'CX-5', minPrice: '0', maxPrice: '800000000', minYear: '2018', maxMileage: '0', sortBy: 'newest',
    })
    expect(catalogRequest({ priceMax: '500000000', maxPrice: '725000000', page: '0', sort: 'other' })).toEqual({
      maxPrice: '725000000', sortBy: 'newest', page: 1, limit: 9,
    })
  })

  it('converts million VND to VND and supports single-ended ranges', () => {
    const data = new FormData()
    data.set('maxPrice', '725.5')
    data.set('model', 'Camry, Civic, , Camry')
    data.set('maxMileage', '0')
    expect(readFilterForm(data).values).toMatchObject({
      minPrice: '', maxPrice: '725500000', model: 'Camry,Civic', maxMileage: '0',
    })
  })

  it('replaces legacy filters while preserving other URL parameters', () => {
    const current = new URLSearchParams('brand=Honda&priceMax=800000000&page=2&utm_source=showroom')
    const next = writeCatalogParams(current, { make: 'TOYOTA', maxPrice: '900000000', page: 1 })
    expect(Object.fromEntries(next)).toEqual({ utm_source: 'showroom', make: 'TOYOTA', maxPrice: '900000000' })
  })

  it('rejects invalid numeric input rather than sending it as a filter', () => {
    const data = new FormData()
    data.set('minPrice', '-0.00000001')
    expect(readFilterForm(data).error.field).toBe('minPrice')
    data.delete('minPrice')
    data.set('maxMileage', 'NaN')
    expect(readFilterForm(data).error.field).toBe('maxMileage')
  })

  it('rejects reversed price and year ranges before sending the request', () => {
    const data = new FormData()
    data.set('minPrice', '800')
    data.set('maxPrice', '500')
    expect(readFilterForm(data).error.field).toBe('maxPrice')
    data.delete('minPrice')
    data.set('minYear', '2024')
    data.set('maxYear', '2022')
    expect(readFilterForm(data).error.field).toBe('maxYear')
  })
})
