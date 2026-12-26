import React from 'react';
import { AuthGatewayPage } from './AuthGatewayPage';

export const StudentLoginPage: React.FC = () => (
  <AuthGatewayPage defaultRole="student" defaultTab="login" />
);
