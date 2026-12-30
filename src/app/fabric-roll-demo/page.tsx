import type { Metadata } from 'next';
import { BeroneeEditorialPage } from '@/components/fabric/BeroneeEditorialPage';

export const metadata: Metadata = {
  title: 'BERONEE — 3D Fabric Roll Demo',
  description:
    'Interactive laboratory demonstration of the BERONEE 3D GLSL fabric roll transition between Adventurer and Historian.',
};

export default function FabricRollDemoPage() {
  return (
    <BeroneeEditorialPage
      forceShowControls={true}
      defaultScrollEnabled={false}
      defaultAxisAngle={18}
      activeRoute="demo"
    />
  );
}
