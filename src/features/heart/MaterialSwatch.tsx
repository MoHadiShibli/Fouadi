// A small sample of a region material, for legends and band labels. Plain
// colours are ordinary views; only the gradient and hatching need a Skia canvas.

import { Canvas, LinearGradient, RoundedRect, Shader, vec } from '@shopify/react-native-skia';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/ui/theme';

import { HATCH_SHADER, heartMaterials, type RegionVisual } from './materials';

export function MaterialSwatch({
  visual,
  width = 34,
  height = 22,
}: {
  visual: RegionVisual;
  width?: number;
  height?: number;
}) {
  const { colors } = useTheme();
  const material = heartMaterials(colors)[visual];
  const radius = Math.min(5, height / 4);

  if (material.kind === 'flat') {
    return (
      <View
        style={[
          styles.swatch,
          {
            width: width - 2,
            height: height - 2,
            borderRadius: radius,
            backgroundColor: material.color,
            borderColor: colors.seam,
          },
        ]}
      />
    );
  }

  return (
    // Static content: warm up so Android draws the first frame immediately.
    <Canvas androidWarmup style={{ width, height }}>
      <RoundedRect x={1} y={1} width={width - 2} height={height - 2} r={radius}>
        {material.kind === 'gradient' ? (
          <LinearGradient
            start={vec(0, 0)}
            end={vec(width, height)}
            colors={[...material.colors]}
            positions={[...material.positions]}
          />
        ) : (
          <Shader
            source={HATCH_SHADER}
            uniforms={{ u_base: material.base, u_line: material.line, u_spacing: 5 }}
          />
        )}
      </RoundedRect>
      <RoundedRect
        x={1}
        y={1}
        width={width - 2}
        height={height - 2}
        r={radius}
        style="stroke"
        strokeWidth={1}
        color={colors.seam}
      />
    </Canvas>
  );
}

const styles = StyleSheet.create({
  swatch: { margin: 1, borderWidth: 1 },
});
