// Line icons, drawn on a 24 by 24 grid.
const shapes = {
  sound: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  mute: 'M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM16 9.500l5 5M21 9.500l-5 5',
  search: 'M10.500 4.500a6 6 0 1 1 0 12a6 6 0 0 1 0-12ZM15 15l5 5',
  close: 'M6 6l12 12M18 6L6 18',
  up: 'M6 14.500l6-6l6 6',
  down: 'M6 9.500l6 6l6-6',
  star: 'M12 4l2.400 5.200l5.600.700l-4.100 3.900l1.100 5.600L12 16.600L7 19.400l1.100-5.600L4 9.900l5.600-.700Z',
  check: 'M5 12.500l4.500 4.500L19 7.500',
  pause: 'M8.500 6v12M15.500 6v12',
  play: 'M8 5.500v13l10.500-6.500Z',
  undo: 'M9 5L4.500 9.500L9 14M5 9.500h9a5 5 0 0 1 0 10h-3',
  copy: 'M9 9h10v11H9ZM15 9V4H5v11h4',
  share: 'M12 15V4M8 7.500L12 3.500l4 4M5.500 12v8h13v-8',
}
export default function Icon({ name, filled }) {
  return (
    <svg className="glyph" viewBox="0 0 24 24" aria-hidden="true" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round">
      <path d={shapes[name]} />
    </svg>
  )
}
