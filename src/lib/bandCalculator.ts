export function roundIeltsOverall(scores: number[]): number {
  if (scores.length === 0) return 0;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  // Official IELTS rounding: .25 rounds up to .5, .75 rounds up to next whole band
  return Math.round(avg * 2) / 2;
}

export function rawToBand(raw: number, type: 'listening' | 'academic_reading' | 'gt_reading'): number {
  const score = Math.max(0, Math.min(40, Math.round(raw)));
  if (type === 'gt_reading') {
    if (score >= 40) return 9.0;
    if (score >= 39) return 8.5;
    if (score >= 37) return 8.0;
    if (score >= 36) return 7.5;
    if (score >= 34) return 7.0;
    if (score >= 32) return 6.5;
    if (score >= 30) return 6.0;
    if (score >= 27) return 5.5;
    if (score >= 23) return 5.0;
    if (score >= 19) return 4.5;
    if (score >= 15) return 4.0;
    if (score >= 12) return 3.5;
    return 3.0;
  }
  if (score >= 39) return 9.0;
  if (score >= 37) return 8.5;
  if (score >= 35) return 8.0;
  if (score >= 33) return 7.5;
  if (score >= 30) return 7.0;
  if (score >= 27) return 6.5;
  if (score >= 23) return 6.0;
  if (score >= 19) return 5.5;
  if (score >= 15) return 5.0;
  if (score >= 13) return 4.5;
  if (score >= 10) return 4.0;
  return 3.5;
}

export function cefrFromBand(band: number): string {
  if (band >= 8.5) return 'C2 Mastery';
  if (band >= 7.0) return 'C1 Operational Proficiency';
  if (band >= 5.5) return 'B2 Upper-Intermediate';
  if (band >= 4.0) return 'B1 Threshold';
  return 'A2 Elementary';
}
