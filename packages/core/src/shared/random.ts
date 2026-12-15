export interface RandomSource {
  getRandomBytes(length: number): Uint8Array;
}
