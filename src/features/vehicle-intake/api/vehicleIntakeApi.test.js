import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  mapIntakeToCreateCarDto,
  mapIntakeToQuickInspectDto,
  getIntakeErrorMessage,
  saveVehicleIntake,
  resetIntakeSessionCache,
} from './vehicleIntakeApi.js';

const sampleIntakePayload = {
  licensePlate: ' 51h-123.45 ',
  vin: '1hgcm82633a004352',
  brand: 'Toyota',
  model: 'Camry 2.5Q',
  year: '2022',
  mileage: '45200',
  transmission: 'automatic',
  fuel: 'gasoline',
  ownership: 'company',
  listedPrice: '850000000',
  floorPrice: '810000000',
  checklist: {
    chassis: true,
    engine: true,
    flood: true,
    odometer: true,
    safety: false,
  },
  notes: '  Xe đẹp, bảo dưỡng hãng đầy đủ  ',
};

describe('mapIntakeToCreateCarDto', () => {
  it('chuyển đổi đúng các trường từ form Nhập xe sang DTO POST /manage/cars', () => {
    expect(mapIntakeToCreateCarDto(sampleIntakePayload)).toEqual({
      vin: '1HGCM82633A004352',
      licensePlate: '51H-123.45',
      make: 'TOYOTA',
      model: 'Camry 2.5Q',
      year: 2022,
      mileage: 45200,
      price: 850000000,
      listedPrice: 850000000,
      floorPrice: 810000000,
      transmission: 'AUTOMATIC',
      fuelType: 'GASOLINE',
      inventoryType: 'OWNED',
      ownerType: 'COMPANY',
      internalNotes: 'Xe đẹp, bảo dưỡng hãng đầy đủ',
    });
  });

  it('gửi kiểu dáng, số chỗ ngồi và màu ngoại/nội thất', () => {
    const dto = mapIntakeToCreateCarDto({
      ...sampleIntakePayload,
      bodyType: 'suv',
      numberOfSeats: '7',
      exteriorColor: '  Trắng ngọc trai ',
      interiorColor: 'Da màu kem',
    });
    expect(dto.bodyType).toBe('SUV');
    expect(dto.specifications).toEqual({ color: 'Trắng ngọc trai', interiorColor: 'Da màu kem', numberOfSeats: 7 });
  });

  it('bỏ qua kiểu dáng không hợp lệ và các thông số để trống', () => {
    const dto = mapIntakeToCreateCarDto({ ...sampleIntakePayload, bodyType: 'TANK', numberOfSeats: '', exteriorColor: '  ', interiorColor: '' });
    expect(dto).not.toHaveProperty('bodyType');
    expect(dto).not.toHaveProperty('specifications');
  });

  it('map đúng xe ký gửi, hộp số hybrid -> CVT và nhiên liệu diesel -> DIESEL', () => {
    const dto = mapIntakeToCreateCarDto({
      ...sampleIntakePayload,
      transmission: 'hybrid',
      fuel: 'diesel',
      ownership: 'consignment',
      notes: '   ',
    });

    expect(dto.transmission).toBe('CVT');
    expect(dto.fuelType).toBe('DIESEL');
    expect(dto.inventoryType).toBe('CONSIGNMENT');
    expect(dto.ownerType).toBe('INDIVIDUAL');
    expect(dto.internalNotes).toBeUndefined();
  });
});

describe('mapIntakeToQuickInspectDto', () => {
  it('map đúng 5 tiêu chí checklist sang criteria của POST /inspections/cars/:id/inspect', () => {
    expect(mapIntakeToQuickInspectDto(sampleIntakePayload)).toEqual({
      criteria: {
        noMajorAccident: true,
        noWaterDamage: true,
        engineGearboxIntact: true,
        verifiedOdo: true,
        electricalSystemPassed: false,
      },
      odo: 45200,
      notes: 'Xe đẹp, bảo dưỡng hãng đầy đủ',
    });
  });
});

describe('saveVehicleIntake', () => {
  beforeEach(() => {
    resetIntakeSessionCache();
  });

  it('lưu hồ sơ xe và trả carId cho luồng kiểm định', async () => {
    const car = { _id: '65f000000000000000000001', vehicleCode: 'TC-2026-0001', status: 'INCOMING' };
    const apiClient = {
      post: vi.fn().mockResolvedValueOnce({ data: { data: car } }),
      put: vi.fn(),
    };

    const result = await saveVehicleIntake(sampleIntakePayload, { apiClient });

    expect(apiClient.post).toHaveBeenCalledExactlyOnceWith(
      '/manage/cars',
      mapIntakeToCreateCarDto(sampleIntakePayload),
    );
    expect(apiClient.put).not.toHaveBeenCalled();
    expect(result).toEqual({ car, carId: car._id });
  });

  it('cập nhật qua PUT /manage/cars/:id nếu lưu lại cùng một xe trong phiên hiện tại', async () => {
    const car = { _id: '65f000000000000000000001', vehicleCode: 'TC-2026-0001', status: 'INCOMING' };
    const apiClient = {
      post: vi.fn().mockResolvedValueOnce({ data: { data: car } }),
      put: vi.fn().mockResolvedValueOnce({ data: { data: car } }),
    };

    await saveVehicleIntake(sampleIntakePayload, { apiClient });
    const updatedPayload = { ...sampleIntakePayload, notes: 'Đã cập nhật hồ sơ xe.' };
    const result = await saveVehicleIntake(updatedPayload, { apiClient });

    expect(apiClient.post).toHaveBeenCalledTimes(1);
    expect(apiClient.put).toHaveBeenCalledExactlyOnceWith(
      '/manage/cars/65f000000000000000000001',
      mapIntakeToCreateCarDto(updatedPayload),
    );
    expect(result).toEqual({ car, carId: car._id });
  });

  it('gắn userMessage tiếng Việt khi BE trả mã lỗi VIN_DUPLICATE hoặc PLATE_DUPLICATE', async () => {
    const dupError = {
      response: { status: 409, data: { code: 'VIN_DUPLICATE' } },
    };
    const apiClient = {
      post: vi.fn().mockRejectedValueOnce(dupError),
      put: vi.fn(),
    };

    await expect(saveVehicleIntake(sampleIntakePayload, { apiClient })).rejects.toMatchObject({
      userMessage: 'Số khung (VIN) này đã tồn tại trong hệ thống.',
    });
    expect(getIntakeErrorMessage({ response: { data: { code: 'PLATE_DUPLICATE' } } })).toBe(
      'Biển số xe này đang tồn tại trong kho xe hoạt động.',
    );
  });
});

