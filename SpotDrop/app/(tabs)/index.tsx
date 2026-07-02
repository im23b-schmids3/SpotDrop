import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as Location from 'expo-location';
import MapView, { Callout, Marker, Region } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type SpotCategory = 'Food' | 'Chill' | 'View' | 'Action';
type VisibilityMode = 'Public' | 'Friends Only' | 'Private';
type LocationMode = 'current' | 'address';

type Spot = {
  id: string;
  title: string;
  description: string;
  createdBy: string;
  category: SpotCategory;
  visibility: VisibilityMode;
  visibleToFriends: string[];
  latitude: number;
  longitude: number;
  address: string;
};

type MeetingPlan = {
  id: string;
  spotId: string;
  spotTitle: string;
  dateLabel: string;
  timeLabel: string;
  invitees: string[];
  createdAt: string;
};

const DEFAULT_REGION: Region = {
  latitude: 40.721,
  longitude: -74.001,
  latitudeDelta: 0.035,
  longitudeDelta: 0.035,
};

const MAP_BOUNDS = {
  minLat: 40.705,
  maxLat: 40.735,
  minLng: -74.02,
  maxLng: -73.975,
};

const CURRENT_USER = 'Alex';
const CATEGORIES: SpotCategory[] = ['Food', 'Chill', 'View', 'Action'];
const VISIBILITY_OPTIONS: VisibilityMode[] = ['Public', 'Friends Only', 'Private'];
const TIME_SLOTS = ['18:00', '19:30', '21:00', '22:30'];

const INITIAL_SPOTS: Spot[] = [
  {
    id: 'spot-1',
    title: 'Secret Rooftop Chill',
    description: 'Quiet skyline corner with low traffic and clean night air.',
    createdBy: 'Alex',
    category: 'Chill',
    visibility: 'Public',
    visibleToFriends: [],
    latitude: 40.724,
    longitude: -74.001,
    address: '173 Greenwich St, New York, NY',
  },
  {
    id: 'spot-2',
    title: 'Best Late-Night Kebab',
    description: 'Street-side grill serving until 2 AM with fast turnaround.',
    createdBy: 'Ben',
    category: 'Food',
    visibility: 'Friends Only',
    visibleToFriends: ['Alex', 'Chloe'],
    latitude: 40.713,
    longitude: -73.988,
    address: '88 Delancey St, New York, NY',
  },
  {
    id: 'spot-3',
    title: 'Hidden Skate Rail',
    description: 'Smooth approach and lights nearby for evening sessions.',
    createdBy: 'Chloe',
    category: 'Action',
    visibility: 'Friends Only',
    visibleToFriends: ['Ben'],
    latitude: 40.729,
    longitude: -74.011,
    address: '455 W 13th St, New York, NY',
  },
  {
    id: 'spot-4',
    title: 'Canal View Cut',
    description: 'Minimal foot traffic and a clear waterline angle at dusk.',
    createdBy: 'Alex',
    category: 'View',
    visibility: 'Private',
    visibleToFriends: [],
    latitude: 40.709,
    longitude: -73.996,
    address: '27 South St, New York, NY',
  },
];

const MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#0b1222' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0b1222' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#7382b3' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#53608d' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1b2646' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#141c37' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#96a7d8' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#06142b' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#4a73ba' }] },
] as const;

function canViewSpot(spot: Spot, currentUser: string): boolean {
  if (spot.visibility === 'Public') {
    return true;
  }

  if (spot.createdBy === currentUser) {
    return true;
  }

  if (spot.visibility === 'Private') {
    return false;
  }

  return spot.visibleToFriends.includes(currentUser);
}

function markerColorForVisibility(visibility: VisibilityMode): string {
  if (visibility === 'Private') {
    return '#A47CFF';
  }

  if (visibility === 'Friends Only') {
    return '#6EE8FF';
  }

  return '#00D1FF';
}

function randomInRange(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function formatLatLngAddress(latitude: number, longitude: number): string {
  return `Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
}

function dateLabelFromNow(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function SpotCard({
  spot,
  onPress,
  onPlanMeeting,
}: {
  spot: Spot;
  onPress: (spot: Spot) => void;
  onPlanMeeting: (spot: Spot) => void;
}) {
  return (
    <Pressable style={styles.card} onPress={() => onPress(spot)}>
      <View style={styles.cardTopRow}>
        <Text style={styles.cardTitle}>{spot.title}</Text>
        <View
          style={[
            styles.visibilityBadge,
            styles[
              spot.visibility === 'Public'
                ? 'publicBadge'
                : spot.visibility === 'Friends Only'
                  ? 'friendsBadge'
                  : 'privateBadge'
            ],
          ]}>
          <Text style={styles.visibilityBadgeText}>{spot.visibility}</Text>
        </View>
      </View>
      <Text style={styles.cardDescription}>{spot.description}</Text>
      <Text style={styles.addressText}>{spot.address}</Text>
      <View style={styles.cardFooter}>
        <Text style={styles.creatorTag}>Created by {spot.createdBy}</Text>
        <Text style={styles.categoryTag}>{spot.category}</Text>
      </View>
      {spot.visibility === 'Friends Only' ? (
        <Text style={styles.visibilityLine}>Shared with: {spot.visibleToFriends.join(', ')}</Text>
      ) : null}
      <Pressable style={styles.inlinePlanButton} onPress={() => onPlanMeeting(spot)}>
        <Text style={styles.inlinePlanButtonText}>Plan a Meeting</Text>
      </Pressable>
    </Pressable>
  );
}

function MeetingCard({ meeting }: { meeting: MeetingPlan }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardTopRow}>
        <Text style={styles.cardTitle}>{meeting.spotTitle}</Text>
        <View style={[styles.visibilityBadge, styles.friendsBadge]}>
          <Text style={styles.visibilityBadgeText}>Scheduled</Text>
        </View>
      </View>
      <Text style={styles.cardDescription}>Date: {meeting.dateLabel}</Text>
      <Text style={styles.addressText}>Time: {meeting.timeLabel}</Text>
      <Text style={styles.visibilityLine}>Invited: {meeting.invitees.join(', ')}</Text>
    </View>
  );
}

export default function SpotDropScreen() {
  const mapRef = useRef<MapView | null>(null);

  const [friends] = useState<string[]>(['Alex', 'Ben', 'Chloe']);
  const [spots, setSpots] = useState<Spot[]>(INITIAL_SPOTS);
  const [meetings, setMeetings] = useState<MeetingPlan[]>([]);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [locationStatus, setLocationStatus] = useState<'pending' | 'granted' | 'denied'>('pending');

  const [modalVisible, setModalVisible] = useState(false);
  const [spotName, setSpotName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SpotCategory>('Chill');
  const [selectedVisibility, setSelectedVisibility] = useState<VisibilityMode>('Public');
  const [selectedFriends, setSelectedFriends] = useState<string[]>([]);
  const [locationMode, setLocationMode] = useState<LocationMode>('current');
  const [manualAddress, setManualAddress] = useState('');
  const [draftCoords, setDraftCoords] = useState<{ latitude: number; longitude: number } | null>(null);

  const [meetingModalVisible, setMeetingModalVisible] = useState(false);
  const [scheduleModalVisible, setScheduleModalVisible] = useState(false);
  const [meetingSpot, setMeetingSpot] = useState<Spot | null>(null);
  const [meetingDateInput, setMeetingDateInput] = useState('');
  const [meetingTimeInput, setMeetingTimeInput] = useState('');
  const [meetingInvitees, setMeetingInvitees] = useState<string[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const dateOptions = useMemo(
    () => [0, 1, 2, 3, 4, 5].map((daysAhead) => dateLabelFromNow(daysAhead)),
    []
  );

  useEffect(() => {
    const requestLocation = async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocationStatus('denied');
        setToastMessage('Location permission denied. Showing default map area.');
        return;
      }

      setLocationStatus('granted');
      const position = await Location.getCurrentPositionAsync({});

      const nextRegion: Region = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      };

      setRegion(nextRegion);
      setDraftCoords({ latitude: nextRegion.latitude, longitude: nextRegion.longitude });
      mapRef.current?.animateToRegion(nextRegion, 550);
    };

    void requestLocation();
  }, []);

  useEffect(() => {
    if (!toastMessage) {
      return;
    }

    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 1800);

    return () => clearTimeout(timer);
  }, [toastMessage]);

  const visibleSpots = useMemo(
    () => spots.filter((spot) => canViewSpot(spot, CURRENT_USER)),
    [spots]
  );

  const toggleFriendSelection = (friendName: string) => {
    setSelectedFriends((prev) =>
      prev.includes(friendName)
        ? prev.filter((name) => name !== friendName)
        : [...prev, friendName]
    );
  };

  const toggleMeetingInvitee = (friendName: string) => {
    setMeetingInvitees((prev) =>
      prev.includes(friendName)
        ? prev.filter((name) => name !== friendName)
        : [...prev, friendName]
    );
  };

  const setCurrentLocationForDraft = async () => {
    try {
      const position = await Location.getCurrentPositionAsync({});
      const coords = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };

      setDraftCoords(coords);
      setLocationMode('current');
      setManualAddress(formatLatLngAddress(coords.latitude, coords.longitude));
      setToastMessage('Current location attached to this spot.');
    } catch {
      const fallback = {
        latitude: region.latitude,
        longitude: region.longitude,
      };

      setDraftCoords(fallback);
      setLocationMode('current');
      setManualAddress(formatLatLngAddress(fallback.latitude, fallback.longitude));
      setToastMessage('Using current map center as spot location.');
    }
  };

  const focusSpotOnMap = (spot: Spot) => {
    const focusedRegion: Region = {
      latitude: spot.latitude,
      longitude: spot.longitude,
      latitudeDelta: 0.008,
      longitudeDelta: 0.008,
    };

    mapRef.current?.animateToRegion(focusedRegion, 650);
    setRegion(focusedRegion);
  };

  const openMeetingPlanner = (spot: Spot) => {
    setMeetingSpot(spot);
    setMeetingDateInput('');
    setMeetingTimeInput('');
    setMeetingInvitees([]);
    setMeetingModalVisible(true);
  };

  const saveMeetingPlan = () => {
    if (!meetingSpot) {
      return;
    }

    if (!meetingDateInput.trim() || !meetingTimeInput.trim()) {
      setToastMessage('Select both date and time for the meeting.');
      return;
    }

    if (meetingInvitees.length === 0) {
      setToastMessage('Select at least one friend to invite.');
      return;
    }

    const newMeeting: MeetingPlan = {
      id: `meeting-${Date.now()}`,
      spotId: meetingSpot.id,
      spotTitle: meetingSpot.title,
      dateLabel: meetingDateInput.trim(),
      timeLabel: meetingTimeInput.trim(),
      invitees: meetingInvitees,
      createdAt: new Date().toISOString(),
    };

    setMeetings((prev) => [newMeeting, ...prev]);
    setMeetingModalVisible(false);
    setMeetingSpot(null);
    setToastMessage('Meeting scheduled!');
  };

  const submitSpot = () => {
    const cleanedName = spotName.trim();
    if (!cleanedName) {
      setToastMessage('Enter a spot name before submitting.');
      return;
    }

    if (selectedVisibility === 'Friends Only' && selectedFriends.length === 0) {
      setToastMessage('Select at least one friend for Friends Only visibility.');
      return;
    }

    if (locationMode === 'address' && !manualAddress.trim()) {
      setToastMessage('Enter an address or use current location.');
      return;
    }

    const latitude =
      locationMode === 'current' && draftCoords
        ? draftCoords.latitude
        : randomInRange(MAP_BOUNDS.minLat, MAP_BOUNDS.maxLat);

    const longitude =
      locationMode === 'current' && draftCoords
        ? draftCoords.longitude
        : randomInRange(MAP_BOUNDS.minLng, MAP_BOUNDS.maxLng);

    const finalAddress =
      locationMode === 'current'
        ? draftCoords
          ? formatLatLngAddress(draftCoords.latitude, draftCoords.longitude)
          : formatLatLngAddress(region.latitude, region.longitude)
        : manualAddress.trim();

    const newSpot: Spot = {
      id: `spot-${Date.now()}`,
      title: cleanedName,
      description: `Fresh ${selectedCategory.toLowerCase()} drop shared with your close circle.`,
      createdBy: CURRENT_USER,
      category: selectedCategory,
      visibility: selectedVisibility,
      visibleToFriends: selectedVisibility === 'Friends Only' ? selectedFriends : [],
      latitude,
      longitude,
      address: finalAddress,
    };

    setSpots((prev) => [newSpot, ...prev]);
    setSpotName('');
    setSelectedCategory('Chill');
    setSelectedVisibility('Public');
    setSelectedFriends([]);
    setLocationMode('current');
    setManualAddress('');
    setModalVisible(false);
    setToastMessage('Spot dropped successfully.');
    focusSpotOnMap(newSpot);
  };

  const keyboardBehavior = Platform.OS === 'ios' ? 'padding' : 'height';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.container}>
        <Text style={styles.headerTitle}>SpotDrop</Text>
        <Text style={styles.headerSubtitle}>
          Signed in as {CURRENT_USER} · {visibleSpots.length} visible spots · {meetings.length} meetings
        </Text>

        <View style={styles.mapContainer}>
          <MapView
            ref={mapRef}
            style={styles.map}
            initialRegion={region}
            region={region}
            onRegionChangeComplete={setRegion}
            showsUserLocation
            customMapStyle={MAP_STYLE}>
            {visibleSpots.map((spot) => (
              <Marker
                key={spot.id}
                coordinate={{ latitude: spot.latitude, longitude: spot.longitude }}
                title={spot.title}
                description={spot.address}
                pinColor={markerColorForVisibility(spot.visibility)}
                onCalloutPress={() => openMeetingPlanner(spot)}>
                <Callout tooltip>
                  <View style={styles.calloutCard}>
                    <Text style={styles.calloutTitle}>{spot.title}</Text>
                    <Text style={styles.calloutAddress}>{spot.address}</Text>
                    <Pressable style={styles.calloutButton} onPress={() => openMeetingPlanner(spot)}>
                      <Text style={styles.calloutButtonText}>Plan a Meeting</Text>
                    </Pressable>
                  </View>
                </Callout>
              </Marker>
            ))}
          </MapView>
          <View style={styles.mapLegend}>
            <Text style={styles.mapLegendText}>
              {locationStatus === 'granted'
                ? 'Live map · GPS active'
                : locationStatus === 'denied'
                  ? 'Live map · GPS permission denied'
                  : 'Live map · Requesting GPS permission'}
            </Text>
          </View>
        </View>

        <Text style={styles.feedTitle}>Spot Discovery Feed</Text>

        <FlatList
          data={visibleSpots}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <SpotCard spot={item} onPress={focusSpotOnMap} onPlanMeeting={openMeetingPlanner} />
          )}
          contentContainerStyle={styles.feedContent}
          showsVerticalScrollIndicator={false}
        />

        <Pressable style={styles.calendarFab} onPress={() => setScheduleModalVisible(true)}>
          <Ionicons name="calendar" size={22} color="#08101D" />
        </Pressable>

        <Pressable style={styles.fab} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={30} color="#03080F" />
        </Pressable>

        {toastMessage ? (
          <View style={styles.toast}>
            <Text style={styles.toastText}>{toastMessage}</Text>
          </View>
        ) : null}

        <Modal animationType="slide" transparent visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
          <View style={styles.modalBackdrop}>
            <KeyboardAvoidingView style={styles.modalKeyboardContainer} behavior={keyboardBehavior}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Drop a Spot</Text>

                <ScrollView
                  style={styles.modalBodyScroll}
                  contentContainerStyle={styles.modalBodyContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}>
                  <Text style={styles.inputLabel}>Spot Name</Text>
                  <TextInput
                    value={spotName}
                    onChangeText={setSpotName}
                    placeholder="Enter spot name"
                    placeholderTextColor="#657094"
                    style={styles.input}
                  />

                  <Text style={styles.inputLabel}>Category</Text>
                  <View style={styles.categoryRow}>
                    {CATEGORIES.map((category) => {
                      const selected = selectedCategory === category;
                      return (
                        <Pressable
                          key={category}
                          style={[styles.categoryChip, selected ? styles.categoryChipSelected : null]}
                          onPress={() => setSelectedCategory(category)}>
                          <Text style={[styles.categoryChipText, selected ? styles.categoryChipTextSelected : null]}>
                            {category}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={styles.inputLabel}>Visibility Mode</Text>
                  <View style={styles.categoryRow}>
                    {VISIBILITY_OPTIONS.map((visibility) => {
                      const selected = selectedVisibility === visibility;
                      return (
                        <Pressable
                          key={visibility}
                          style={[styles.categoryChip, selected ? styles.categoryChipSelected : null]}
                          onPress={() => {
                            setSelectedVisibility(visibility);
                            if (visibility !== 'Friends Only') {
                              setSelectedFriends([]);
                            }
                          }}>
                          <Text style={[styles.categoryChipText, selected ? styles.categoryChipTextSelected : null]}>
                            {visibility}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {selectedVisibility === 'Friends Only' ? (
                    <>
                      <Text style={styles.inputLabel}>Allowed Friends</Text>
                      <View style={styles.friendChecklist}>
                        {friends
                          .filter((friend) => friend !== CURRENT_USER)
                          .map((friend) => {
                            const selected = selectedFriends.includes(friend);

                            return (
                              <Pressable
                                key={friend}
                                style={styles.friendRow}
                                onPress={() => toggleFriendSelection(friend)}>
                                <Ionicons
                                  name={selected ? 'checkbox' : 'square-outline'}
                                  size={19}
                                  color={selected ? '#58E3FF' : '#7684AA'}
                                />
                                <Text style={styles.friendName}>{friend}</Text>
                              </Pressable>
                            );
                          })}
                      </View>
                    </>
                  ) : null}

                  <Text style={styles.inputLabel}>Location</Text>
                  <View style={styles.locationModeRow}>
                    <Pressable
                      style={[
                        styles.locationModeButton,
                        locationMode === 'current' ? styles.locationModeButtonActive : null,
                      ]}
                      onPress={() => {
                        setLocationMode('current');
                        void setCurrentLocationForDraft();
                      }}>
                      <Text
                        style={[
                          styles.locationModeButtonText,
                          locationMode === 'current' ? styles.locationModeButtonTextActive : null,
                        ]}>
                        Use Current Location
                      </Text>
                    </Pressable>
                    <Pressable
                      style={[
                        styles.locationModeButton,
                        locationMode === 'address' ? styles.locationModeButtonActive : null,
                      ]}
                      onPress={() => setLocationMode('address')}>
                      <Text
                        style={[
                          styles.locationModeButtonText,
                          locationMode === 'address' ? styles.locationModeButtonTextActive : null,
                        ]}>
                        Enter Address
                      </Text>
                    </Pressable>
                  </View>

                  {locationMode === 'address' ? (
                    <TextInput
                      value={manualAddress}
                      onChangeText={setManualAddress}
                      placeholder="Type an address"
                      placeholderTextColor="#657094"
                      style={styles.input}
                    />
                  ) : (
                    <Text style={styles.currentLocationPreview}>
                      {draftCoords
                        ? formatLatLngAddress(draftCoords.latitude, draftCoords.longitude)
                        : 'Tap Use Current Location to attach coordinates'}
                    </Text>
                  )}
                </ScrollView>

                <View style={styles.modalActionsFooter}>
                  <Pressable style={styles.cancelButton} onPress={() => setModalVisible(false)}>
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable style={styles.submitButton} onPress={submitSpot}>
                    <Text style={styles.submitButtonText}>Submit Spot</Text>
                  </Pressable>
                </View>
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>

        <Modal
          animationType="slide"
          transparent
          visible={meetingModalVisible}
          onRequestClose={() => setMeetingModalVisible(false)}>
          <View style={styles.modalBackdrop}>
            <KeyboardAvoidingView style={styles.modalKeyboardContainer} behavior={keyboardBehavior}>
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>Plan a Meeting</Text>
                <Text style={styles.meetingSpotLabel}>Spot: {meetingSpot?.title ?? 'No spot selected'}</Text>

                <ScrollView
                  style={styles.modalBodyScroll}
                  contentContainerStyle={styles.modalBodyContent}
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}>
                  <Text style={styles.inputLabel}>Date</Text>
                  <TextInput
                    value={meetingDateInput}
                    onChangeText={setMeetingDateInput}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#657094"
                    style={styles.input}
                  />

                  <Text style={styles.inputLabel}>Quick Date Picks</Text>
                  <View style={styles.categoryRow}>
                    {dateOptions.map((dateOption) => {
                      const selected = meetingDateInput === dateOption;
                      return (
                        <Pressable
                          key={dateOption}
                          style={[styles.categoryChip, selected ? styles.categoryChipSelected : null]}
                          onPress={() => setMeetingDateInput(dateOption)}>
                          <Text style={[styles.categoryChipText, selected ? styles.categoryChipTextSelected : null]}>
                            {dateOption}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={styles.inputLabel}>Time</Text>
                  <TextInput
                    value={meetingTimeInput}
                    onChangeText={setMeetingTimeInput}
                    placeholder="HH:MM"
                    placeholderTextColor="#657094"
                    style={styles.input}
                  />

                  <Text style={styles.inputLabel}>Quick Time Picks</Text>
                  <View style={styles.categoryRow}>
                    {TIME_SLOTS.map((time) => {
                      const selected = meetingTimeInput === time;
                      return (
                        <Pressable
                          key={time}
                          style={[styles.categoryChip, selected ? styles.categoryChipSelected : null]}
                          onPress={() => setMeetingTimeInput(time)}>
                          <Text style={[styles.categoryChipText, selected ? styles.categoryChipTextSelected : null]}>
                            {time}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={styles.inputLabel}>Invite Friends</Text>
                  <View style={styles.friendChecklist}>
                    {friends
                      .filter((friend) => friend !== CURRENT_USER)
                      .map((friend) => {
                        const selected = meetingInvitees.includes(friend);

                        return (
                          <Pressable
                            key={friend}
                            style={styles.friendRow}
                            onPress={() => toggleMeetingInvitee(friend)}>
                            <Ionicons
                              name={selected ? 'checkbox' : 'square-outline'}
                              size={19}
                              color={selected ? '#58E3FF' : '#7684AA'}
                            />
                            <Text style={styles.friendName}>{friend}</Text>
                          </Pressable>
                        );
                      })}
                  </View>
                </ScrollView>

                <View style={styles.modalActionsFooter}>
                  <Pressable style={styles.cancelButton} onPress={() => setMeetingModalVisible(false)}>
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </Pressable>
                  <Pressable style={styles.submitButton} onPress={saveMeetingPlan}>
                    <Text style={styles.submitButtonText}>Save Meeting</Text>
                  </Pressable>
                </View>
              </View>
            </KeyboardAvoidingView>
          </View>
        </Modal>

        <Modal
          animationType="slide"
          visible={scheduleModalVisible}
          onRequestClose={() => setScheduleModalVisible(false)}>
          <SafeAreaView style={styles.scheduleSafeArea} edges={['top', 'bottom']}>
            <View style={styles.scheduleContainer}>
              <View style={styles.scheduleHeaderRow}>
                <Text style={styles.scheduleTitle}>My Schedule Dashboard</Text>
                <Pressable
                  hitSlop={10}
                  style={styles.scheduleCloseButton}
                  onPress={() => setScheduleModalVisible(false)}>
                  <Ionicons name="close" size={26} color="#A9EEFF" />
                </Pressable>
              </View>

              <FlatList
                data={meetings}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => <MeetingCard meeting={item} />}
                ListEmptyComponent={
                  <View style={styles.emptyScheduleCard}>
                    <Text style={styles.emptyScheduleTitle}>No meetings planned yet</Text>
                    <Text style={styles.emptyScheduleText}>Open any spot and press Plan a Meeting.</Text>
                  </View>
                }
                contentContainerStyle={styles.scheduleContent}
                showsVerticalScrollIndicator={false}
              />
            </View>
          </SafeAreaView>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#05060A',
  },
  container: {
    flex: 1,
    backgroundColor: '#05060A',
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  headerTitle: {
    color: '#E9ECFF',
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    color: '#8FA2CC',
    marginTop: 4,
    marginBottom: 14,
    fontSize: 13,
  },
  mapContainer: {
    height: '44%',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#29315B',
    backgroundColor: '#0A0F1D',
    overflow: 'hidden',
    marginBottom: 14,
  },
  map: {
    width: '100%',
    height: '100%',
  },
  mapLegend: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    backgroundColor: '#111938',
    borderWidth: 1,
    borderColor: '#2F3D7A',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  mapLegendText: {
    color: '#9DB4FF',
    fontSize: 11,
    fontWeight: '600',
  },
  calloutCard: {
    minWidth: 220,
    backgroundColor: '#0E1630',
    borderColor: '#2E4B97',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
  },
  calloutTitle: {
    color: '#EAF0FF',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },
  calloutAddress: {
    color: '#AFC0E8',
    fontSize: 12,
    marginBottom: 8,
  },
  calloutButton: {
    alignSelf: 'flex-start',
    borderRadius: 10,
    backgroundColor: '#36D4FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  calloutButtonText: {
    color: '#08101D',
    fontWeight: '700',
    fontSize: 12,
  },
  feedTitle: {
    color: '#DCE2FF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  feedContent: {
    paddingBottom: 110,
    gap: 10,
  },
  scheduleSafeArea: {
    flex: 1,
    backgroundColor: '#05060A',
  },
  scheduleContainer: {
    flex: 1,
    backgroundColor: '#05060A',
    paddingHorizontal: 16,
    paddingTop: 28,
  },
  scheduleHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  scheduleTitle: {
    color: '#E9ECFF',
    fontSize: 24,
    fontWeight: '700',
    flex: 1,
    paddingRight: 12,
  },
  scheduleCloseButton: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#2A4A8A',
    backgroundColor: '#101A35',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  scheduleContent: {
    paddingBottom: 20,
    paddingHorizontal: 1,
    gap: 10,
  },
  emptyScheduleCard: {
    borderRadius: 16,
    borderColor: '#232C52',
    borderWidth: 1,
    backgroundColor: '#0C1225',
    padding: 16,
  },
  emptyScheduleTitle: {
    color: '#EAF0FF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptyScheduleText: {
    color: '#9BB1DF',
    fontSize: 13,
  },
  card: {
    backgroundColor: '#0C1225',
    borderColor: '#232C52',
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  cardTitle: {
    color: '#EDF1FF',
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  visibilityBadge: {
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  publicBadge: {
    backgroundColor: '#08242D',
    borderColor: '#29BFE0',
  },
  friendsBadge: {
    backgroundColor: '#14263A',
    borderColor: '#6EE8FF',
  },
  privateBadge: {
    backgroundColor: '#21152D',
    borderColor: '#9A74F2',
  },
  visibilityBadgeText: {
    color: '#D8E5FF',
    fontSize: 11,
    fontWeight: '600',
  },
  cardDescription: {
    color: '#A4B2D8',
    marginTop: 10,
    fontSize: 13,
    lineHeight: 18,
  },
  addressText: {
    color: '#90E6FF',
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
  },
  cardFooter: {
    marginTop: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  creatorTag: {
    color: '#8BDDF8',
    fontSize: 12,
    fontWeight: '600',
  },
  categoryTag: {
    color: '#BFA8FF',
    fontSize: 12,
    fontWeight: '600',
  },
  visibilityLine: {
    marginTop: 8,
    color: '#8DB0E8',
    fontSize: 12,
  },
  inlinePlanButton: {
    marginTop: 10,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#2E4B97',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: '#131D38',
  },
  inlinePlanButtonText: {
    color: '#98E6FF',
    fontWeight: '700',
    fontSize: 12,
  },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 30,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#37D6FF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#37D6FF',
    shadowOpacity: 0.95,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
  calendarFab: {
    position: 'absolute',
    left: 18,
    bottom: 30,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#A47CFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#A47CFF',
    shadowOpacity: 0.9,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 0 },
    elevation: 9,
  },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 20,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#121A33',
    borderColor: '#2D4AA1',
    borderWidth: 1,
  },
  toastText: {
    color: '#CFE0FF',
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 3, 7, 0.74)',
    justifyContent: 'flex-end',
  },
  modalKeyboardContainer: {
    justifyContent: 'flex-end',
  },
  modalCard: {
    maxHeight: '90%',
    backgroundColor: '#0A1020',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderColor: '#1F2A52',
    paddingTop: 18,
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  modalTitle: {
    color: '#EBEEFF',
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 16,
  },
  meetingSpotLabel: {
    color: '#9EB3E4',
    marginBottom: 14,
    fontWeight: '600',
  },
  modalBodyScroll: {
    maxHeight: 420,
  },
  modalBodyContent: {
    paddingBottom: 8,
  },
  inputLabel: {
    color: '#A7B4DA',
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '600',
  },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A3668',
    backgroundColor: '#0E1630',
    color: '#EAF0FF',
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 16,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  categoryChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2B3159',
    backgroundColor: '#12172A',
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  categoryChipSelected: {
    borderColor: '#45D3F8',
    backgroundColor: '#13283B',
  },
  categoryChipText: {
    color: '#9CAAD0',
    fontWeight: '600',
    fontSize: 12,
  },
  categoryChipTextSelected: {
    color: '#A9EEFF',
  },
  friendChecklist: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#26315A',
    backgroundColor: '#10192F',
    padding: 10,
    marginBottom: 16,
    gap: 8,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  friendName: {
    color: '#C2D2F8',
    fontSize: 13,
    fontWeight: '600',
  },
  locationModeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  locationModeButton: {
    flex: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2B3159',
    backgroundColor: '#11172C',
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  locationModeButtonActive: {
    borderColor: '#45D3F8',
    backgroundColor: '#13283B',
  },
  locationModeButtonText: {
    color: '#8EA0CD',
    textAlign: 'center',
    fontWeight: '600',
    fontSize: 12,
  },
  locationModeButtonTextActive: {
    color: '#A9EEFF',
  },
  currentLocationPreview: {
    color: '#90E6FF',
    marginBottom: 16,
    fontSize: 12,
    fontWeight: '600',
  },
  modalActionsFooter: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1C274B',
  },
  cancelButton: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A355F',
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#AAB7DC',
    fontWeight: '600',
  },
  submitButton: {
    flex: 1,
    borderRadius: 12,
    backgroundColor: '#34D4FF',
    paddingVertical: 12,
    alignItems: 'center',
  },
  submitButtonText: {
    color: '#031018',
    fontWeight: '700',
  },
});
