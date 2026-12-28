import styles from './PhotoSection.module.css'

/** Hình vẽ góc chụp. Nét thường là xe, nét màu nhấn là phần phải thấy rõ trong ảnh. */

const Hot = ({ children }) => <g className={styles.hot}>{children}</g>
const Phone = ({ x, y, turn = 0 }) => (
  <g className={styles.phone} transform={`translate(${x} ${y}) rotate(${turn})`}>
    <rect x="-6" y="-10" width="12" height="20" rx="2" /><circle cx="0" cy="-6" r="1.6" />
  </g>
)

const face = (
  <>
    <path d="M46 46 L57 22 Q58 20 61 20 H99 Q102 20 103 22 L114 46" />
    <path d="M52 44 L61 26 H99 L108 44 Z" />
    <path d="M38 76 V56 Q38 46 48 46 H112 Q122 46 122 56 V76 Z" />
    <path d="M44 76 V85 H56 V76 M104 76 V85 H116 V76" />
  </>
)
const side = (
  <>
    <path d="M12 68 V56 Q13 49 24 47 L43 44 L60 27 Q62 25 66 25 H102 Q107 25 110 28 L126 44 L142 48 Q148 50 148 56 V68 H131 M107 68 H53 M29 68 H12" />
    <path d="M50 44 L64 30 H82 V44 Z M87 30 H102 L117 44 H87 Z M84 30 V66 M88 50 H94 M56 50 H62" />
    <circle cx="41" cy="69" r="11" /><circle cx="41" cy="69" r="5" /><circle cx="119" cy="69" r="11" /><circle cx="119" cy="69" r="5" />
  </>
)
const seat = (x) => (
  <path d={`M${x} 82 V70 Q${x} 64 ${x + 6} 64 H${x + 26} Q${x + 32} 64 ${x + 32} 70 V82 M${x + 3} 64 V40 Q${x + 3} 34 ${x + 9} 34 H${x + 23} Q${x + 29} 34 ${x + 29} 40 V64 M${x + 10} 34 V27 H${x + 22} V34`} />
)

const DRAWINGS = {
  front: ['Đầu xe nhìn chính diện, thấy đủ hai đèn pha và biển số', <>
    {face}<path d="M64 56 H96 M66 61 H94" />
    <Hot><path d="M42 54 H57 L54 62 H42 Z M118 54 H103 L106 62 H118 Z" /><rect x="68" y="66" width="24" height="7" rx="1" /></Hot>
  </>],
  rear: ['Đuôi xe nhìn chính diện, cốp đóng kín, thấy đủ hai đèn hậu và biển số', <>
    {face}<path d="M50 50 H110 M58 72 H102" />
    <Hot><rect x="41" y="53" width="13" height="10" rx="2" /><rect x="106" y="53" width="13" height="10" rx="2" /><rect x="67" y="56" width="26" height="8" rx="1" /></Hot>
  </>],
  left: ['Toàn bộ bên trái xe từ đầu đến đuôi, các cửa đóng', <>{side}<Hot><path d="M8 88 H152 M14 84 L8 88 L14 92 M146 84 L152 88 L146 92" /></Hot></>],
  right: ['Toàn bộ bên phải xe từ đầu đến đuôi, các cửa đóng', <>
    <g transform="translate(160 0) scale(-1 1)">{side}</g><Hot><path d="M8 88 H152 M14 84 L8 88 L14 92 M146 84 L152 88 L146 92" /></Hot>
  </>],
  engine_bay: ['Khoang máy nhìn từ trên xuống với nắp capô mở, thấy đủ hai góc trong cùng', <>
    <path d="M34 34 L42 8 H118 L126 34 M50 28 L55 14 H105 L110 28" />
    <path d="M30 34 H130 V78 Q130 88 120 88 H40 Q30 88 30 78 Z" />
    <rect x="60" y="44" width="38" height="24" rx="3" /><path d="M66 50 H92 M66 56 H92 M66 62 H92 M52 80 H108" /><rect x="106" y="60" width="16" height="13" rx="2" /><circle cx="44" cy="66" r="7" />
    <Hot><circle cx="42" cy="43" r="8" /><circle cx="118" cy="43" r="8" /></Hot>
  </>],
  dashboard: ['Bảng đồng hồ khi nổ máy, thấy rõ số km và các đèn đang sáng', <>
    <path d="M16 78 V46 Q16 20 44 20 H116 Q144 20 144 46 V78 Z" /><circle cx="48" cy="50" r="20" /><circle cx="112" cy="50" r="20" />
    <path d="M48 50 L36 40 M112 50 L122 38 M48 34 V37 M32 50 H35 M64 50 H61 M112 34 V37 M96 50 H99 M128 50 H125" />
    <Hot><rect x="68" y="58" width="24" height="11" rx="2" /><path d="M73 61 V66 M78 61 V66 M83 61 V66 M88 61 V66" /><circle cx="74" cy="34" r="3.5" /><path d="M86 30.5 L90 37.5 H82 Z" /></Hot>
  </>],
  cabin: ['Khoang lái nhìn từ cửa bên lái, thấy vô lăng, màn hình và hai ghế trước', <>
    <path d="M10 30 Q50 16 84 26 L84 44 Q48 38 10 50 Z" />{seat(74)}{seat(114)}<path d="M8 90 H152" />
    <Hot><ellipse cx="36" cy="54" rx="14" ry="19" /><ellipse cx="36" cy="54" rx="4" ry="6" /><path d="M36 60 V73 M32 53 L22 50 M40 53 L50 50" /><rect x="60" y="27" width="19" height="12" rx="2" /></Hot>
  </>],
  driver_floor: ['Sàn xe và chân ghế lái sau khi nhấc thảm, thấy ốc và ray ghế', <>
    <path d="M62 52 Q56 52 56 46 L52 14 Q52 8 58 8 H66 Q71 8 72 14 L78 40 H116 Q124 40 124 47 Q124 52 118 52 Z" />
    <path d="M10 82 H150 M12 82 Q12 60 26 50 Q32 46 36 52 Q28 62 26 82" /><path d="M68 52 L64 68 M112 52 L116 68" />
    <Hot><path d="M52 68 H130 V74 H52 Z" /><circle cx="60" cy="71" r="4.5" /><circle cx="122" cy="71" r="4.5" /><path d="M40 82 H146" /></Hot>
  </>],
  door_frame: ['Khung cửa bên lái khi mở hết cửa, thấy bản lề và chốt khóa', <>
    <path d="M58 86 V38 L82 12 H140 V86 Z M66 80 V41 L86 19 H132 V80 Z" /><path d="M58 84 L16 92 V46 L58 38 M22 52 L52 46 V62 L22 68 Z M24 78 H32" />
    <Hot><rect x="53" y="46" width="10" height="8" rx="1" /><rect x="53" y="70" width="10" height="8" rx="1" /><path d="M126 50 H136 V60 H126 Z M129 55 H133" /></Hot>
  </>],
  trunk_floor: ['Cốp xe mở, tấm lót được nhấc lên, thấy sàn cốp và hốc bên dưới', <>
    <path d="M36 32 L44 8 H116 L124 32 M26 86 V42 Q26 32 36 32 H124 Q134 32 134 42 V86 Z M38 78 L46 44 H114 L122 78 Z" /><path d="M46 44 L52 24 H108 L114 44" />
    <Hot><ellipse cx="80" cy="62" rx="24" ry="11" /><ellipse cx="80" cy="62" rx="8" ry="4" /></Hot>
  </>],
  damage: ['Một chỗ trầy hoặc móp trên thân xe, thấy cả phần xung quanh', <>
    <path d="M14 24 Q80 10 146 24 V84 H14 Z M74 18 V84 M84 42 H98 M14 62 H146" />
    <Hot><circle cx="48" cy="48" r="20" /><path d="M36 54 L46 44 L48 48 L60 38 M42 57 L52 49" /></Hot>
  </>],
  rear_seats: ['Hàng ghế sau nhìn từ cửa sau, thấy đủ ghế và sàn', <>
    <Hot><path d="M22 68 V34 Q22 28 28 28 H132 Q138 28 138 34 V68 M16 80 V70 Q16 64 22 64 H138 Q144 64 144 70 V80 Z M60 28 V64 M100 28 V64" /></Hot>
    <path d="M32 28 V20 H48 V28 M72 28 V20 H88 V28 M112 28 V20 H128 V28 M10 90 H150" />
  </>],
  seat_belt: ['Dây an toàn ghế lái kéo hết ra, thấy phần cuối dây', <>
    <path d="M28 86 V12 H44 V86 M24 86 H48" /><rect x="110" y="38" width="22" height="12" rx="2" /><path d="M132 41 H140 V47 H132" />
    <path d="M44 24 L110 40 M44 32 L110 48" />
    <Hot><rect x="24" y="58" width="24" height="18" rx="2" /><path d="M48 60 Q76 60 76 74 M48 72 Q64 72 64 82 M76 74 V88 M64 82 V88" /></Hot>
  </>],
  under_dashboard: ['Đưa điện thoại xuống dưới vô lăng rồi chụp ngược lên', <>
    <path d="M10 22 H96 Q118 22 122 40 H60 L52 48 H10" /><ellipse cx="104" cy="44" rx="7" ry="22" transform="rotate(24 104 44)" /><path d="M98 42 L84 36" />
    <Hot><path d="M14 48 H52 L60 40 H88 M24 48 V54 M36 48 V54 M66 40 V46" /><path d="M50 72 V60 M45 64 L50 59 L55 64" /></Hot><Phone x={50} y={84} turn={90} />
  </>],
  underbody: ['Đứng bên ngoài, hạ điện thoại sát đất rồi chụp vào gầm xe', <>
    <g transform="translate(26 -8) scale(.86)">{side}</g><path d="M4 62 H156" />
    <Hot><path d="M52 57 H138" /><path d="M36 80 L56 66 M49 66 L56 66 L55 73" /></Hot><Phone x={26} y={86} turn={55} />
  </>],
  tires: ['Mặt lốp nhìn gần, thấy rõ gai lốp', <>
    <circle cx="54" cy="50" r="38" /><circle cx="54" cy="50" r="22" /><circle cx="54" cy="50" r="6" /><path d="M54 28 V44 M54 56 V72 M32 50 H48 M60 50 H76" />
    <Hot><rect x="106" y="12" width="34" height="76" rx="9" /><path d="M118 12 V88 M128 12 V88 M106 26 L118 32 M106 44 L118 50 M106 62 L118 68 M140 26 L128 32 M140 44 L128 50 M140 62 L128 68" /></Hot>
  </>],
  inspection_sticker: ['Tem đăng kiểm trên kính lái, thấy rõ ngày hết hạn', <>
    <path d="M14 80 L34 20 Q36 16 41 16 H119 Q124 16 126 20 L146 80 Z M22 76 L40 23 H120 L138 76 Z M60 76 L86 60" />
    <Hot><rect x="98" y="30" width="22" height="26" rx="2" /><path d="M102 37 H116 M102 43 H116 M102 49 H110" /></Hot>
  </>],
  service_history: ['Trang sổ bảo dưỡng có ngày và số km, thông tin cá nhân được che', <>
    <path d="M80 18 Q56 8 24 14 V82 Q56 76 80 86 Q104 76 136 82 V14 Q104 8 80 18 Z M80 18 V86" />
    <path className={styles.masked} d="M34 26 H68 V34 H34 Z M34 40 H58 V48 H34 Z" />
    <Hot><path d="M92 28 H124 M92 40 H124 M92 52 H124 M92 64 H112 M34 60 H68 M34 68 H60" /></Hot>
  </>],
  other: ['Bộ phận bạn muốn gửi thêm nằm giữa khung hình', <>
    <g transform="translate(8 14) scale(.9)">{side}</g>
    <Hot><path d="M58 28 V16 H72 M102 16 H116 V28 M116 72 V84 H102 M72 84 H58 V72 M87 42 V58 M79 50 H95" /></Hot>
  </>],
}

/** @ears .sdd/features/used-car-consignment/SPEC.md#REQ-F22 */
export default function PhotoIllustration({ name }) {
  const [description, drawing] = DRAWINGS[name] ?? ['Chụp rõ phần xe theo hướng dẫn', <>{side}</>]
  return (
    <svg className={styles.illustration} viewBox="0 0 160 100" role="img" aria-label={`Hình minh họa: ${description}`}>
      {drawing}
    </svg>
  )
}
