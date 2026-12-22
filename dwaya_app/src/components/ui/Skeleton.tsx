import React, {useEffect, useRef} from 'react';
import {Animated, View} from 'react-native';
import {COLORS} from '../../constants/theme';

const Skeleton: React.FC = () => {
  const o = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(o, {toValue: 1, duration: 600, useNativeDriver: true}),
      Animated.timing(o, {toValue: 0.5, duration: 600, useNativeDriver: true}),
    ]));
    a.start();
    return () => a.stop();
  }, [o]);
  return (
    <View accessible accessibilityLabel="Chargement en cours" style={{padding: 16}}>
      {[0, 1, 2].map(i => (
        <Animated.View key={i} style={{opacity: o, backgroundColor: COLORS.blanc, borderRadius: 16, padding: 16, marginBottom: 12}}>
          {['70%', '45%', '85%'].map(w => (
            <View key={w} style={{width: w as `${number}%`, height: 14, borderRadius: 7, backgroundColor: '#E2E8F0', marginVertical: 6}} />
          ))}
        </Animated.View>
      ))}
    </View>
  );
};
export default Skeleton;
