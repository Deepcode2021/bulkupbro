import { ImageResponse } from 'next/og';

export const size = {
  width: 180,
  height: 180,
};

export const contentType = 'image/png';

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#181A18',
          borderRadius: 40,
          border: '6px solid #2E332E',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 16,
            height: 108,
          }}
        >
          <div
            style={{
              width: 24,
              height: 42,
              borderRadius: 8,
              backgroundColor: '#969B94',
            }}
          />
          <div
            style={{
              width: 24,
              height: 72,
              borderRadius: 8,
              backgroundColor: 'rgba(183, 243, 107, 0.65)',
            }}
          />
          <div
            style={{
              width: 24,
              height: 108,
              borderRadius: 8,
              backgroundColor: '#B7F36B',
            }}
          />
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
