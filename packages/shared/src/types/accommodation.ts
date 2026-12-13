export type AccommodationListing = {
  id: string;
  title: string;
  propertyType: string;
  area: string;
  travelNote: string | null;
  annualPriceNaira: number;
  coverImageUrl: string | null;
  features: string[];
};