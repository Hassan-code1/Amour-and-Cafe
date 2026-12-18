import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  ReactNode,
} from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { getButtonClasses, type ButtonVariant } from './button-styles';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  isLoading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  isLoading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`cursor-pointer ${getButtonClasses(variant, className)}`}
      {...props}
    >
      {children}
    </button>
  );
}

export interface LinkButtonProps extends LinkProps {
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}

export function LinkButton({
  variant = 'primary',
  className = '',
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link className={getButtonClasses(variant, className)} {...props}>
      {children}
    </Link>
  );
}

export interface AnchorButtonProps
  extends AnchorHTMLAttributes<HTMLAnchorElement> {
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
}

export function AnchorButton({
  variant = 'secondary',
  className = '',
  children,
  ...props
}: AnchorButtonProps) {
  return (
    <a className={getButtonClasses(variant, className)} {...props}>
      {children}
    </a>
  );
}
