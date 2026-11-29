import { useNavigate } from 'react-router-dom'
import { VehicleIntakePage } from '../../features/vehicle-intake'
import { useInspectionAccess } from '../../features/inspection/hooks/useInspectionAccess'
import { ADMIN_PATHS } from '../../router/paths'

export default function AdminVehicleIntakePage() {
  const navigate = useNavigate()
  const access = useInspectionAccess()

  return (
    <VehicleIntakePage
      onSaved={access.read && access.write
        ? (carId) => navigate(`${ADMIN_PATHS.inspection}/${encodeURIComponent(carId)}`)
        : undefined}
    />
  )
}
