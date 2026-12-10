import { ImageResponse } from 'next/og';

export const size = {
  width: 64,
  height: 64,
};
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0A0A0F',
          borderRadius: 16,
          border: '2px solid #292936',
        }}
      >
        <svg width="46" height="46" viewBox="0 0 64 64" fill="none">
          <path d="M10 8H54L49 16.5H36.5V31.5L32 36L27.5 31.5V16.5H15L10 8Z" fill="#6C4DFF" />
          <path d="M11 19.5L22.5 23V43.5L30 50.5V57.5L13.5 44.5C11.9 43.2 11 41.3 11 39.2V19.5Z" fill="#6C4DFF" />
          <path d="M53 19.5L41.5 23V43.5L34 50.5V57.5L50.5 44.5C52.1 43.2 53 41.3 53 39.2V19.5Z" fill="#A78BFA" />
          <path d="M32 38.5L38.5 45L32 51.5L25.5 45L32 38.5Z" fill="#D1C4FF" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
