import { InstallAppButton } from '../../components/pwa/InstallAppButton';
import { AboutSection } from './AboutSection';
import { AccommodationSection } from './AccommodationSection';
import { CampusMapSection } from './CampusMapSection';
import { HeroSection } from './HeroSection';
import { LatestUpdatesSection } from './LatestUpdatesSection';
import { MarketplaceSection } from './MarketplaceSection';
import { ResumptionGuideLink } from './ResumptionGuideLink';
import { StudentsSection } from './StudentsSection';

export default function HomePage() {
  return (
    <div className="flex flex-col gap-10">
      <HeroSection />
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-10 md:px-8">
        <div className="-mt-6 flex justify-center">
          <InstallAppButton />
        </div>
        <ResumptionGuideLink />
        <LatestUpdatesSection />
        <StudentsSection />
        <AboutSection />
        <AccommodationSection />
        <CampusMapSection />
        <MarketplaceSection />
      </div>
    </div>
  );
}