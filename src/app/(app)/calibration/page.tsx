import { PageHeader } from "@/components/shared/page-header";
import { CalibrationLab } from "@/components/calibration/calibration-lab";

export const metadata = { title: "Calibration Lab" };

export default function CalibrationPage() {
  return (
    <>
      <PageHeader
        title="Calibration Lab"
        description="Practice probabilistic reasoning and confidence calibration with the same verified math that powers the platform's analytics. Every exercise shows both probability and natural-frequency formats."
      />
      <CalibrationLab />
    </>
  );
}
