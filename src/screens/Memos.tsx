import { useCallback, useEffect, useRef, useState } from 'react'
import { View, StyleSheet, FlatList, Pressable } from 'react-native'
import {
  RecordingPresets,
  type RecordingOptions,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio'
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated'
import MemoItem, { Memo } from '../components/MemoItem'

const recordingOptions: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  isMeteringEnabled: true,
}

/**
 * Audio recorder home screen
 */
export default function MemosScreen() {
  const audioRecorder = useAudioRecorder(recordingOptions)
  const recorderState = useAudioRecorderState(audioRecorder, 100)
  const [memos, setMemos] = useState<Memo[]>([])
  const audioMeteringRef = useRef<number[]>([])
  const metering = useSharedValue(-100)
  const isRecordingShared = useSharedValue(false)

  useEffect(() => {
    isRecordingShared.value = recorderState.isRecording
  }, [recorderState.isRecording, isRecordingShared])

  useEffect(() => {
    if (recorderState.isRecording && typeof recorderState.metering === 'number') {
      metering.value = recorderState.metering
      audioMeteringRef.current.push(recorderState.metering)
    }
  }, [recorderState, metering])

  /**
   * Start recording
   */
  const startRecording = useCallback(async () => {
    try {
      audioMeteringRef.current = []

      const permission = await requestRecordingPermissionsAsync()
      if (!permission.granted) {
        console.warn('Microphone permission was denied')
        return
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      })

      await audioRecorder.prepareToRecordAsync()
      audioRecorder.record()
    } catch (err) {
      console.error('Failed to start recording', err)
    }
  }, [audioRecorder])

  /**
   * Stop recording and save the memo
   */
  const stopRecording = useCallback(async () => {
    if (!recorderState.isRecording) {
      return
    }

    try {
      await audioRecorder.stop()
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      })
      const uri = audioRecorder.uri ?? recorderState.url
      // Reset metering to cancel the wave animation
      metering.value = -100
      if (uri) {
        const recordedMetering = [...audioMeteringRef.current]
        setMemos((existingMemos) => [
          { uri, metering: recordedMetering },
          ...existingMemos,
        ])
      }
    } catch (err) {
      console.error('Failed to stop recording', err)
    }
  }, [audioRecorder, recorderState.isRecording, recorderState.url, metering])

  /**
   * Red circle animation
   */
  const animatedRedCircle = useAnimatedStyle(() => ({
    width: withTiming(isRecordingShared.value ? 35 : 58),
    borderRadius: withTiming(isRecordingShared.value ? 5 : 29),
  }))

  /**
   * Recording wave animation
   */
  const animatedRecording = useAnimatedStyle(() => {
    const size = withTiming(
      interpolate(metering.value, [-160, -60, 0], [0, 0, -30]),
      { duration: 100 }
    )
    return {
      top: size,
      bottom: size,
      left: size,
      right: size,
      backgroundColor: `rgba(255, 45, 0, ${interpolate(
        metering.value,
        [-160, -60, -10],
        [0.7, 0.3, 0.7]
      )})`,
    }
  })

  return (
    <View style={styles.container}>
      <FlatList
        data={memos}
        keyExtractor={(item) => item.uri}
        renderItem={({ item }) => <MemoItem memo={item} />}
      />

      <View style={styles.footer}>
        <View>
          <Animated.View style={[styles.recordWave, animatedRecording]} />
          <Pressable
            style={styles.recordButton}
            onPress={recorderState.isRecording ? stopRecording : startRecording}
          >
            <Animated.View style={[styles.redCircle, animatedRedCircle]} />
          </Pressable>
        </View>
      </View>
    </View>
  )
}

/**
 * Styles
 */
const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#ecf0f1',
  },
  footer: {
    backgroundColor: 'white',
    height: 150,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    borderWidth: 3,
    borderColor: 'gray',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
  },
  recordWave: {
    position: 'absolute',
    top: -20,
    bottom: -20,
    left: -20,
    right: -20,
    borderRadius: 1000,
  },
  redCircle: {
    backgroundColor: 'orangered',
    aspectRatio: 1,
  },
})
