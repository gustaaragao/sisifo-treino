import React from 'react';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop
} from 'react-native-svg';

export function BrandMarkSvg({ size = 34 }: { size?: number }): React.JSX.Element {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityLabel="Sísifo Treino">
      <Defs>
        <LinearGradient id="sisifo-bg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#1c1c1f" />
          <Stop offset="100%" stopColor="#09090b" />
        </LinearGradient>
        <LinearGradient id="sisifo-mountain" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#3f3f46" />
          <Stop offset="100%" stopColor="#18181b" />
        </LinearGradient>
        <LinearGradient id="sisifo-boulder" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#f4f4f5" />
          <Stop offset="55%" stopColor="#a1a1aa" />
          <Stop offset="100%" stopColor="#52525b" />
        </LinearGradient>
      </Defs>

      <Rect width="512" height="512" rx="112" fill="#09090b" />
      <Rect
        x="20"
        y="20"
        width="472"
        height="472"
        rx="94"
        fill="url(#sisifo-bg)"
        stroke="#52525b"
        strokeWidth="10"
      />

      {/* Encosta íngreme da montanha */}
      <Path d="M56 440 L424 148 L456 176 L456 440 Z" fill="url(#sisifo-mountain)" />
      <Path
        d="M56 440 L424 148"
        stroke="#71717a"
        strokeWidth="8"
        strokeLinecap="round"
      />

      {/* Rocha grande e facetada de Sísifo */}
      <G>
        <Circle cx="310" cy="176" r="70" fill="url(#sisifo-boulder)" />
        <Path
          d="M266 138 L302 122 L346 140 L358 178 L322 194 L274 172 Z"
          fill="#e4e4e7"
          fillOpacity={0.28}
        />
        <Path
          d="M254 190 L292 204 L334 232"
          fill="none"
          stroke="#27272a"
          strokeOpacity={0.45}
          strokeWidth="6"
          strokeLinecap="round"
        />
      </G>

      {/* Figura de Sísifo empurrando a rocha morro acima */}
      <G strokeLinecap="round" strokeLinejoin="round">
        <Circle cx="212" cy="222" r="20" fill="#e4e4e7" />
        <Path d="M204 246 L172 308" stroke="#e4e4e7" strokeWidth="26" />
        <Path d="M204 252 L248 228 L256 206" fill="none" stroke="#e4e4e7" strokeWidth="18" />
        <Path d="M196 264 L242 246 L258 222" fill="none" stroke="#a1a1aa" strokeWidth="15" />
        <Path d="M172 308 L138 350 L118 390" fill="none" stroke="#e4e4e7" strokeWidth="20" />
        <Path d="M176 308 L206 324 L192 356" fill="none" stroke="#e4e4e7" strokeWidth="20" />
      </G>
    </Svg>
  );
}
