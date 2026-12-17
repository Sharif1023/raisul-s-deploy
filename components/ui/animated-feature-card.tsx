import type { ComponentPropsWithoutRef } from 'react';

export type AnimatedFeatureCardProps = ComponentPropsWithoutRef<'article'>;

export function AnimatedFeatureCard({ className, children, ...props }: AnimatedFeatureCardProps) {
  return <article {...props} className={`rml-animated-feature-card relative isolate overflow-hidden ${className ?? ''}`}>
    <div className="rml-feature-card-glow" aria-hidden="true"/>
    <div className="rml-feature-card-content">{children}</div>
  </article>;
}
