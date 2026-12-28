// The one slow sum of the translator, for the browser's fast lanes. AssemblyScript, not TypeScript:
// npx -p assemblyscript asc scripts/translator-kernel.ts -O3 --noAssert --runtime stub --enable simd --importMemory -o kernel.wasm
// The result is kept as text in lib/translator.ts.

/** out = table x vector. The table has 4-bit steps, 32 to a group, with one size per group. The vector is in whole steps of `unit`. */
export function mul(table: usize, sizes: usize, vector: usize, rows: i32, cols: i32, out: usize, unit: f32): void {
  const low = i8x16.splat(15),
    eight = i8x16.splat(8);
  for (let r = 0; r < rows; r++) {
    let sum = f32x4.splat(0),
      x = vector;
    for (let c = 0; c < cols; c += 32) {
      const v = v128.load(table),
        a = i8x16.sub(v128.and(v, low), eight),
        b = i8x16.sub(i8x16.shr_u(v, 4), eight);
      const s = i32x4.add(
        i32x4.add(
          i32x4.dot_i16x8_s(i16x8.extend_low_i8x16_s(a), v128.load(x)),
          i32x4.dot_i16x8_s(i16x8.extend_high_i8x16_s(a), v128.load(x, 16)),
        ),
        i32x4.add(
          i32x4.dot_i16x8_s(i16x8.extend_low_i8x16_s(b), v128.load(x, 32)),
          i32x4.dot_i16x8_s(i16x8.extend_high_i8x16_s(b), v128.load(x, 48)),
        ),
      );
      sum = f32x4.add(sum, f32x4.mul(f32x4.convert_i32x4_s(s), v128.load32_splat(sizes)));
      table += 16;
      sizes += 4;
      x += 64;
    }
    f32.store(
      out,
      (f32x4.extract_lane(sum, 0) + f32x4.extract_lane(sum, 1) + f32x4.extract_lane(sum, 2) + f32x4.extract_lane(sum, 3)) * unit,
    );
    out += 4;
  }
}
