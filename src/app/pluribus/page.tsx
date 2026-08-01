import type { Metadata } from 'next';
import { Pluribus } from './client/Pluribus';

export const metadata: Metadata = {
  title: 'Pluribus',
};

export default function PluribusPage() {
  return <Pluribus />;
}
