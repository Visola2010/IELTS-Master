import { jsPDF } from 'jspdf';
import type { DashboardData, UserProfile } from '../types/ielts';

export function exportProgressReportPdf(user: UserProfile, dashboard: DashboardData): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  let y = 50;

  // Header band
  doc.setFillColor(11, 22, 44);
  doc.rect(0, 0, 595, 92, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.text('IELTS MASTERY — OFFICIAL PROGRESS REPORT', margin, 42);
  doc.setFontSize(10);
  doc.setTextColor(191, 219, 254);
  doc.text(
    `Candidate: ${user.name} (${user.email})  |  Track: ${user.exam_type.toUpperCase()}  |  Generated: ${new Date().toLocaleDateString()}`,
    margin,
    66
  );

  y = 122;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text('Band Score Summary', margin, y);
  y += 18;

  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Estimated Overall Band: ${dashboard.estimatedOverall.toFixed(1)}`, margin, y);
  doc.text(`Target Band: ${dashboard.targetBand.toFixed(1)}`, margin + 200, y);
  doc.text(`Days Until Exam: ${dashboard.daysToExam} (${dashboard.examDate})`, margin + 340, y);
  y += 22;

  doc.text(
    `Listening: ${dashboard.sectionScores.listening.toFixed(1)}   |   Reading: ${dashboard.sectionScores.reading.toFixed(
      1
    )}   |   Writing: ${dashboard.sectionScores.writing.toFixed(1)}   |   Speaking: ${dashboard.sectionScores.speaking.toFixed(1)}`,
    margin,
    y
  );
  y += 24;

  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, 551, y);
  y += 24;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text('Study Consistency & Volume', margin, y);
  y += 18;
  doc.setFontSize(10.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Active Daily Streak: ${dashboard.streakDays} days`, margin, y);
  doc.text(`Weekly Study Time: ${dashboard.weeklyTotalMinutes} minutes`, margin + 190, y);
  doc.text(`Completed Tests: ${dashboard.completedMockTests}`, margin + 380, y);
  y += 28;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text('Detected Weaknesses & Priority Focus', margin, y);
  y += 18;
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  for (const w of dashboard.weaknesses) {
    const lines = doc.splitTextToSize(`• [${w.priority}] ${w.area}: ${w.advice}`, 505);
    doc.text(lines, margin, y);
    y += lines.length * 14 + 4;
  }

  y += 14;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.text('Personalized Next Steps', margin, y);
  y += 18;
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  for (const rec of dashboard.dailyRecommendations) {
    const lines = doc.splitTextToSize(`• ${rec.title} (${rec.durationMin} min) — ${rec.reason}`, 505);
    doc.text(lines, margin, y);
    y += lines.length * 14 + 4;
  }

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'IELTS Mastery — "Don\'t just practice IELTS. Understand your mistakes, master your weaknesses, and achieve your target band."',
    margin,
    795
  );

  doc.save(`IELTS-Mastery-Report-${user.name.replace(/\s+/g, '-')}.pdf`);
}

export function exportTestResultPdf(params: {
  title: string;
  candidateName: string;
  section: string;
  rawScore: number;
  totalQuestions: number;
  bandScore: number;
  timeSpentSec: number;
  weaknesses: string[];
}): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;

  doc.setFillColor(11, 22, 44);
  doc.rect(0, 0, 595, 86, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('IELTS MASTERY — TEST PERFORMANCE REPORT', margin, 40);
  doc.setFontSize(10);
  doc.setTextColor(191, 219, 254);
  doc.text(`Candidate: ${params.candidateName}  |  Date: ${new Date().toLocaleString()}`, margin, 62);

  let y = 118;
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.text(params.title, margin, y);
  y += 24;

  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  doc.text(`Section: ${params.section.toUpperCase()}`, margin, y);
  doc.text(`Raw Score: ${params.rawScore} / ${params.totalQuestions}`, margin + 170, y);
  doc.text(`Estimated Band: ${params.bandScore.toFixed(1)}`, margin + 330, y);
  y += 20;
  doc.text(`Time Spent: ${Math.floor(params.timeSpentSec / 60)}m ${params.timeSpentSec % 60}s`, margin, y);
  y += 30;

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(12.5);
  doc.text('Diagnostic Weaknesses Identified', margin, y);
  y += 18;
  doc.setFontSize(10);
  doc.setTextColor(51, 65, 85);
  for (const w of params.weaknesses) {
    const lines = doc.splitTextToSize(`• ${w}`, 505);
    doc.text(lines, margin, y);
    y += lines.length * 14 + 4;
  }

  doc.save(`IELTS-Test-Result-${params.section}.pdf`);
}
