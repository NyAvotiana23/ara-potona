import {
  IonApp,
  IonIcon,
  IonLabel,
  IonRouterOutlet,
  IonTabBar,
  IonTabButton,
  IonTabs,
  setupIonicReact,
} from '@ionic/react';
import { IonReactRouter } from '@ionic/react-router';
import {
  bookOutline,
  checkboxOutline,
  homeOutline,
  mapOutline,
  personOutline,
} from 'ionicons/icons';
import { Navigate, Route } from 'react-router-dom';
import { NotificationRouter } from '@/app/navigation/NotificationRouter';
import { UnclaimedRecording } from '@/app/navigation/UnclaimedRecording';
import { HomePage } from '@/modules/home/HomePage';
import { QuotesPage } from '@/modules/quotes/QuotesPage';
import { DayPage } from '@/modules/reviews/DayPage';
import { ReviewsPage } from '@/modules/reviews/ReviewsPage';
import { LockGate } from '@/modules/security/LockGate';
import { SecurityPage } from '@/modules/security/SecurityPage';
import { MapPage } from '@/modules/places/MapPage';
import { TaskFormPage } from '@/modules/tasks/TaskFormPage';
import { TasksPage } from '@/modules/tasks/TasksPage';
import { PlaceDetailPage } from '@/modules/places/PlaceDetailPage';
import { PlaceFormPage } from '@/modules/places/PlaceFormPage';
import { PlacesPage } from '@/modules/places/PlacesPage';
import { Bootstrap } from '@/app/providers/Bootstrap';
import { CategoriesPage } from '@/modules/categories/CategoriesPage';
import { MemoriesPage } from '@/modules/memories/MemoriesPage';
import { MemoryDetailPage } from '@/modules/memories/MemoryDetailPage';
import { MemoryFormPage } from '@/modules/memories/MemoryFormPage';
import { ReminderFormPage } from '@/modules/reminders/ReminderFormPage';
import { RemindersPage } from '@/modules/reminders/RemindersPage';
import { ProfilePage } from '@/modules/settings/ProfilePage';
import { WelcomeGate } from '@/modules/settings/WelcomeGate';
import { ErrorBoundary } from '@/shared/errors';
import { t } from '@/shared/i18n';

setupIonicReact({ mode: 'md' });

const tabs = [
  { path: '/home', icon: homeOutline, label: t('tab.home') },
  { path: '/memories', icon: bookOutline, label: t('tab.memories') },
  { path: '/map', icon: mapOutline, label: t('tab.map') },
  { path: '/tasks', icon: checkboxOutline, label: t('tab.tasks') },
  { path: '/profile', icon: personOutline, label: t('tab.profile') },
];

export function App() {
  return (
    <IonApp>
      <ErrorBoundary>
        <Bootstrap>
          <LockGate>
            <WelcomeGate>
              <IonReactRouter>
                <NotificationRouter />
                <UnclaimedRecording />
                <IonTabs>
                  <IonRouterOutlet>
                    <Route path="/home" element={<HomePage />} />
                    <Route path="/memories" element={<MemoriesPage />} />
                    <Route path="/memories/new" element={<MemoryFormPage />} />
                    <Route path="/memories/:id" element={<MemoryDetailPage />} />
                    <Route path="/memories/:id/edit" element={<MemoryFormPage />} />
                    <Route path="/map" element={<MapPage />} />
                    <Route path="/places" element={<PlacesPage />} />
                    <Route path="/places/new" element={<PlaceFormPage />} />
                    <Route path="/places/:id" element={<PlaceDetailPage />} />
                    <Route path="/places/:id/edit" element={<PlaceFormPage />} />
                    <Route path="/day/:date" element={<DayPage />} />
                    <Route path="/reviews" element={<ReviewsPage />} />
                    <Route path="/quotes" element={<QuotesPage />} />
                    <Route path="/tasks" element={<TasksPage />} />
                    <Route path="/tasks/new" element={<TaskFormPage />} />
                    <Route path="/tasks/:id" element={<TaskFormPage />} />
                    <Route path="/reminders" element={<RemindersPage />} />
                    <Route path="/reminders/new" element={<ReminderFormPage />} />
                    <Route path="/reminders/:id" element={<ReminderFormPage />} />
                    <Route path="/profile" element={<ProfilePage />} />
                    <Route path="/profile/categories" element={<CategoriesPage />} />
                    <Route path="/profile/security" element={<SecurityPage />} />
                    <Route path="*" element={<Navigate to="/home" replace />} />
                  </IonRouterOutlet>
                  <IonTabBar slot="bottom">
                    {tabs.map((tab) => (
                      <IonTabButton key={tab.path} tab={tab.path.slice(1)} href={tab.path}>
                        <IonIcon icon={tab.icon} aria-hidden />
                        <IonLabel>{tab.label}</IonLabel>
                      </IonTabButton>
                    ))}
                  </IonTabBar>
                </IonTabs>
              </IonReactRouter>
            </WelcomeGate>
          </LockGate>
        </Bootstrap>
      </ErrorBoundary>
    </IonApp>
  );
}
