import { Card, CardContent } from '@/components/ui/card';

interface StatsOverviewProps {
  todayXP: number;
  streak: number;
  cardsDue: number;
  level: string;
}

export function StatsOverview({ todayXP, streak, cardsDue, level }: StatsOverviewProps) {
  const stats = [
    { label: 'XP Today', value: todayXP, color: 'var(--color-xp)' },
    { label: 'Streak', value: `${streak} 🔥`, color: 'var(--color-streak)' },
    { label: 'Cards Due', value: cardsDue, color: 'var(--color-text)' },
    { label: 'Level', value: level, color: 'var(--color-primary-light)' },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <Card key={stat.label}>
          <CardContent>
            <p className="text-sm text-[var(--color-text-muted)]">{stat.label}</p>
            <p className="text-2xl font-bold" style={{ color: stat.color }}>
              {stat.value}
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
