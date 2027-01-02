import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <Card>
      <CardHeader className="space-y-2 pb-3">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-3.5 w-2/3" />
      </CardHeader>
      <CardContent className="space-y-2.5">
        {Array.from({ length: lines }).map((_, idx) => (
          <Skeleton
            key={idx}
            className={idx === lines - 1 ? "h-4 w-1/2" : "h-4 w-full"}
          />
        ))}
      </CardContent>
    </Card>
  );
}
