import type { Metadata } from 'next';
import { DashboardClient } from './DashboardClient';

export const metadata: Metadata = {
  title: 'Bảng điều khiển',
  description: 'Theo dõi tiến độ học tập, nhiệm vụ và thành tích của bạn.',
};

export default function DashboardPage() {
  return <DashboardClient />;
}
