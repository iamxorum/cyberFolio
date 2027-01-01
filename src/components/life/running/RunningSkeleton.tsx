import Bone from '../Skeleton';
import SectionTitle from './SectionTitle';
import { panel } from './styles';

function BonePanel({ className = '', body }: { className?: string; body: string }) {
  return (
    <div className={`${panel} ${className} flex flex-col gap-3`}>
      <Bone className="h-3 w-28" />
      <Bone className={`${body} w-full`} />
    </div>
  );
}

export default function RunningSkeleton() {
  return (
    <section id="running" aria-busy="true" aria-label="Loading running data" className="flex flex-col gap-6 sm:gap-8 font-mono scroll-mt-20">
      <SectionTitle />
      <div className="flex flex-col lg:flex-row gap-3 sm:gap-4">
        <BonePanel className="lg:w-2/3" body="h-36" />
        <BonePanel className="lg:w-1/3" body="h-36" />
      </div>
      <div className="flex flex-col lg:flex-row gap-3 sm:gap-4">
        <BonePanel className="lg:w-2/3" body="h-64" />
        <BonePanel className="lg:w-1/3" body="h-36" />
      </div>
      <BonePanel body="h-32" />
    </section>
  );
}
