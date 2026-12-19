// ============================================================
// DWAYA – Icônes vectorielles géométriques pures React Native
// (aucune dépendance native supplémentaire → build Android garanti)
// ============================================================
import React from 'react';
import {StyleSheet, View} from 'react-native';
import {COLORS} from '../../constants/theme';

interface IconProps {
  size?: number;
  color?: string;
}

export const DwayaLogoMark: React.FC<{size?: number}> = ({size = 64}) => {
  const radius = Math.round(size * 0.28);
  const crossArm = Math.round(size * 0.46);
  const crossThick = Math.max(4, Math.round(size * 0.14));

  return (
    <View style={[styles.logoOuter, {width: size, height: size, borderRadius: radius}]}>
      <View
        style={[
          styles.logoGlow,
          {width: size * 0.88, height: size * 0.88, borderRadius: radius - 2},
        ]}>
        <View
          style={[
            styles.crossBar,
            {width: crossArm, height: crossThick, borderRadius: crossThick / 2},
          ]}
        />
        <View
          style={[
            styles.crossBar,
            {width: crossThick, height: crossArm, borderRadius: crossThick / 2},
          ]}
        />
        <View
          style={[
            styles.logoDot,
            {
              width: Math.max(7, Math.round(size * 0.16)),
              height: Math.max(7, Math.round(size * 0.16)),
              borderRadius: size * 0.08,
              top: size * 0.12,
              right: size * 0.12,
            },
          ]}
        />
      </View>
    </View>
  );
};

export const IconSearch: React.FC<IconProps> = ({size = 20, color = COLORS.texteSecondaire}) => {
  const ring = Math.round(size * 0.68);
  const stroke = Math.max(2, Math.round(size * 0.11));
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.searchRing,
          {
            width: ring,
            height: ring,
            borderRadius: ring / 2,
            borderColor: color,
            borderWidth: stroke,
            top: size * 0.06,
            left: size * 0.06,
          },
        ]}
      />
      <View
        style={[
          styles.searchHandle,
          {
            width: Math.round(size * 0.34),
            height: stroke,
            borderRadius: stroke / 2,
            backgroundColor: color,
            bottom: size * 0.14,
            right: size * 0.06,
          },
        ]}
      />
    </View>
  );
};

export const IconMapPin: React.FC<IconProps> = ({size = 20, color = COLORS.turquoise}) => {
  const head = Math.round(size * 0.68);
  const inner = Math.round(size * 0.24);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.pinHead,
          {
            width: head,
            height: head,
            borderRadius: head / 2,
            borderBottomRightRadius: 2,
            backgroundColor: color,
            top: size * 0.06,
          },
        ]}>
        <View
          style={[
            styles.pinInner,
            {width: inner, height: inner, borderRadius: inner / 2},
          ]}
        />
      </View>
    </View>
  );
};

export const IconClock: React.FC<IconProps> = ({size = 20, color = COLORS.turquoise}) => {
  const stroke = Math.max(1.8, size * 0.1);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.circleOutline,
          {
            width: size * 0.88,
            height: size * 0.88,
            borderRadius: size * 0.44,
            borderWidth: stroke,
            borderColor: color,
          },
        ]}>
        <View
          style={[
            styles.clockHandV,
            {height: size * 0.28, width: stroke, backgroundColor: color},
          ]}
        />
        <View
          style={[
            styles.clockHandH,
            {width: size * 0.22, height: stroke, backgroundColor: color},
          ]}
        />
      </View>
    </View>
  );
};

export const IconDocument: React.FC<IconProps> = ({size = 20, color = COLORS.turquoise}) => {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.docBody,
          {
            width: size * 0.72,
            height: size * 0.88,
            borderRadius: size * 0.14,
            borderWidth: stroke,
            borderColor: color,
          },
        ]}>
        <View style={[styles.docLine, {backgroundColor: color, width: '62%'}]} />
        <View style={[styles.docLine, {backgroundColor: color, width: '62%'}]} />
        <View style={[styles.docLine, {backgroundColor: color, width: '40%'}]} />
      </View>
    </View>
  );
};

export const IconUsers: React.FC<IconProps> = ({size = 20, color = COLORS.turquoise}) => {
  const head = Math.round(size * 0.34);
  const bodyW = Math.round(size * 0.6);
  const bodyH = Math.round(size * 0.32);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.userHead,
          {
            width: head,
            height: head,
            borderRadius: head / 2,
            backgroundColor: color,
            top: size * 0.14,
            left: size * 0.18,
          },
        ]}
      />
      <View
        style={[
          styles.userBody,
          {
            width: bodyW,
            height: bodyH,
            borderTopLeftRadius: bodyH,
            borderTopRightRadius: bodyH,
            borderBottomLeftRadius: 3,
            borderBottomRightRadius: 3,
            backgroundColor: color,
            bottom: size * 0.14,
            left: size * 0.05,
          },
        ]}
      />
      <View
        style={[
          styles.userHead,
          {
            width: head * 0.82,
            height: head * 0.82,
            borderRadius: head * 0.41,
            backgroundColor: color,
            opacity: 0.6,
            top: size * 0.24,
            right: size * 0.1,
          },
        ]}
      />
      <View
        style={[
          styles.userBody,
          {
            width: bodyW * 0.56,
            height: bodyH * 0.8,
            borderTopRightRadius: bodyH,
            borderBottomRightRadius: 3,
            backgroundColor: color,
            opacity: 0.6,
            bottom: size * 0.14,
            right: size * 0.04,
          },
        ]}
      />
    </View>
  );
};

export const IconPill: React.FC<IconProps> = ({size = 20, color = COLORS.turquoise}) => {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.pillShape,
          {
            width: size * 0.86,
            height: size * 0.44,
            borderRadius: size * 0.22,
            borderWidth: stroke,
            borderColor: color,
          },
        ]}>
        <View style={[styles.pillHalf, {backgroundColor: color}]} />
      </View>
    </View>
  );
};

export const IconShield: React.FC<IconProps> = ({size = 20, color = COLORS.turquoise}) => {
  const stroke = Math.max(1.8, size * 0.09);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.shieldShape,
          {
            width: size * 0.72,
            height: size * 0.84,
            borderWidth: stroke,
            borderColor: color,
            borderTopLeftRadius: size * 0.16,
            borderTopRightRadius: size * 0.16,
            borderBottomLeftRadius: size * 0.42,
            borderBottomRightRadius: size * 0.42,
          },
        ]}>
        <View
          style={[
            styles.shieldCheck,
            {
              width: size * 0.28,
              height: size * 0.16,
              borderLeftWidth: stroke,
              borderBottomWidth: stroke,
              borderColor: color,
            },
          ]}
        />
      </View>
    </View>
  );
};

export const IconCheck: React.FC<IconProps> = ({size = 18, color = COLORS.blanc}) => {
  const stroke = Math.max(2.2, size * 0.14);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.checkMark,
          {
            width: size * 0.56,
            height: size * 0.3,
            borderLeftWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: color,
          },
        ]}
      />
    </View>
  );
};

export const IconPlus: React.FC<IconProps> = ({size = 18, color = COLORS.bleuNuit}) => {
  const stroke = Math.max(2.2, size * 0.14);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.crossBar,
          {width: size * 0.72, height: stroke, borderRadius: stroke / 2, backgroundColor: color},
        ]}
      />
      <View
        style={[
          styles.crossBar,
          {width: stroke, height: size * 0.72, borderRadius: stroke / 2, backgroundColor: color},
        ]}
      />
    </View>
  );
};

export const IconArrowLeft: React.FC<IconProps> = ({size = 20, color = COLORS.blanc}) => {
  const stroke = Math.max(2, size * 0.11);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.arrowHead,
          {
            width: size * 0.42,
            height: size * 0.42,
            borderLeftWidth: stroke,
            borderBottomWidth: stroke,
            borderColor: color,
            left: size * 0.24,
          },
        ]}
      />
      <View
        style={[
          styles.arrowShaft,
          {width: size * 0.62, height: stroke, borderRadius: stroke / 2, backgroundColor: color},
        ]}
      />
    </View>
  );
};

export const IconBell: React.FC<IconProps> = ({size = 18, color = COLORS.turquoise}) => {
  const stroke = Math.max(1.8, size * 0.1);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.bellDome,
          {
            width: size * 0.66,
            height: size * 0.62,
            borderTopLeftRadius: size * 0.34,
            borderTopRightRadius: size * 0.34,
            borderBottomLeftRadius: 2,
            borderBottomRightRadius: 2,
            borderWidth: stroke,
            borderColor: color,
            top: size * 0.12,
          },
        ]}
      />
      <View
        style={[
          styles.bellBase,
          {width: size * 0.82, height: stroke, borderRadius: stroke / 2, backgroundColor: color, bottom: size * 0.22},
        ]}
      />
      <View
        style={[
          styles.bellClapper,
          {
            width: size * 0.22,
            height: size * 0.12,
            borderBottomLeftRadius: size * 0.12,
            borderBottomRightRadius: size * 0.12,
            backgroundColor: color,
            bottom: size * 0.08,
          },
        ]}
      />
    </View>
  );
};

export const IconLogout: React.FC<IconProps> = ({size = 20, color = COLORS.blanc}) => {
  const stroke = Math.max(1.8, size * 0.1);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.logoutFrame,
          {
            width: size * 0.56,
            height: size * 0.78,
            borderWidth: stroke,
            borderRightWidth: 0,
            borderColor: color,
            borderTopLeftRadius: 4,
            borderBottomLeftRadius: 4,
            left: size * 0.08,
          },
        ]}
      />
      <View
        style={[
          styles.arrowShaft,
          {
            width: size * 0.48,
            height: stroke,
            backgroundColor: color,
            borderRadius: stroke / 2,
            right: size * 0.1,
          },
        ]}
      />
      <View
        style={[
          styles.arrowHeadRight,
          {
            width: size * 0.28,
            height: size * 0.28,
            borderTopWidth: stroke,
            borderRightWidth: stroke,
            borderColor: color,
            right: size * 0.12,
          },
        ]}
      />
    </View>
  );
};

export const IconNavigation: React.FC<IconProps> = ({size = 18, color = COLORS.blanc}) => (
  <View style={[styles.box, {width: size, height: size}]}>
    <View
      style={[
        styles.navArrow,
        {
          borderBottomWidth: size * 0.74,
          borderLeftWidth: size * 0.34,
          borderRightWidth: size * 0.34,
          borderBottomColor: color,
        },
      ]}
    />
  </View>
);

export const IconClose: React.FC<IconProps> = ({size = 18, color = COLORS.texteSecondaire}) => {
  const stroke = Math.max(2, size * 0.12);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.crossDiag1,
          {width: size * 0.72, height: stroke, borderRadius: stroke / 2, backgroundColor: color},
        ]}
      />
      <View
        style={[
          styles.crossDiag2,
          {width: size * 0.72, height: stroke, borderRadius: stroke / 2, backgroundColor: color},
        ]}
      />
    </View>
  );
};

export const IconChevronRight: React.FC<IconProps> = ({size = 18, color = COLORS.texteSecondaire}) => {
  const stroke = Math.max(2, size * 0.12);
  return (
    <View style={[styles.box, {width: size, height: size}]}>
      <View
        style={[
          styles.arrowHeadRight,
          {
            width: size * 0.42,
            height: size * 0.42,
            borderTopWidth: stroke,
            borderRightWidth: stroke,
            borderColor: color,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  box: {alignItems: 'center', justifyContent: 'center', position: 'relative'},
  logoOuter: {
    backgroundColor: COLORS.turquoise,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(67,198,172,0.55)',
  },
  logoGlow: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  crossBar: {position: 'absolute', backgroundColor: COLORS.blanc},
  logoDot: {position: 'absolute', backgroundColor: COLORS.menthe},
  searchRing: {position: 'absolute'},
  searchHandle: {position: 'absolute', transform: [{rotate: '45deg'}]},
  pinHead: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{rotate: '45deg'}],
  },
  pinInner: {backgroundColor: COLORS.blanc},
  circleOutline: {alignItems: 'center', justifyContent: 'center', position: 'relative'},
  clockHandV: {position: 'absolute', bottom: '50%', borderRadius: 2},
  clockHandH: {position: 'absolute', left: '50%', borderRadius: 2},
  docBody: {alignItems: 'flex-start', justifyContent: 'center', paddingHorizontal: '16%', gap: 3},
  docLine: {height: 2, borderRadius: 1},
  userHead: {position: 'absolute'},
  userBody: {position: 'absolute'},
  pillShape: {
    transform: [{rotate: '-35deg'}],
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  pillHalf: {width: '50%', height: '100%'},
  shieldShape: {alignItems: 'center', justifyContent: 'center'},
  shieldCheck: {transform: [{rotate: '-45deg'}], marginTop: -2},
  checkMark: {transform: [{rotate: '-45deg'}], marginTop: -2},
  arrowHead: {position: 'absolute', transform: [{rotate: '45deg'}]},
  arrowHeadRight: {position: 'absolute', transform: [{rotate: '45deg'}]},
  arrowShaft: {position: 'absolute'},
  bellDome: {position: 'absolute'},
  bellBase: {position: 'absolute'},
  bellClapper: {position: 'absolute'},
  logoutFrame: {position: 'absolute'},
  navArrow: {
    width: 0,
    height: 0,
    backgroundColor: 'transparent',
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    transform: [{rotate: '38deg'}],
  },
  crossDiag1: {position: 'absolute', transform: [{rotate: '45deg'}]},
  crossDiag2: {position: 'absolute', transform: [{rotate: '-45deg'}]},
});
