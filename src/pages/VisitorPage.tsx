import React from 'react';
import { AuthGatewayPage } from './AuthGatewayPage';

export const VisitorPage: React.FC = () => (
  <AuthGatewayPage defaultRole="visitor" defaultTab="register" />
);
