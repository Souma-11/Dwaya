// ============================================================
// DWAYA – Champ de saisie moderne avec focus visuel et icône
// ============================================================
import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, TextInputProps, View} from 'react-native';
import {COLORS, FONTS, SIZES} from '../../constants/theme';

interface Props extends TextInputProps {
  label: string;
  error?: string;
  leftIcon?: React.ReactNode;
}

const TextField: React.FC<Props> = ({label, error, leftIcon, style, onFocus, onBlur, ...input}) => {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.fieldBox,
          focused && styles.fieldFocused,
          !!error && styles.fieldError,
        ]}>
        {leftIcon ? <View style={styles.iconSlot}>{leftIcon}</View> : null}
        <TextInput
          {...input}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          accessibilityLabel={label}
          placeholderTextColor={COLORS.texteSecondaire}
          style={[styles.input, style]}
          secureTextEntry={input.secureTextEntry && !visible}
        />
        {input.secureTextEntry ? (
          <Pressable
            onPress={() => setVisible(v => !v)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>
            <View style={styles.oeil}>
              <View style={styles.pupille} />
              {visible ? <View style={styles.barre} /> : null}
            </View>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {marginBottom: 14},
  label: {
    fontFamily: FONTS.texteBold,
    fontSize: SIZES.petit,
    color: COLORS.texte,
    marginBottom: 6,
  },
  fieldBox: {
    minHeight: SIZES.champ,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.bordure,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceSubtle,
    paddingHorizontal: 14,
  },
  fieldFocused: {
    borderColor: COLORS.turquoise,
    backgroundColor: COLORS.blanc,
  },
  fieldError: {
    borderColor: COLORS.erreur,
    backgroundColor: COLORS.erreurFond,
  },
  oeil: {width: 24, height: 16, borderRadius: 10, borderWidth: 2, borderColor: COLORS.turquoiseTexte, alignItems: 'center', justifyContent: 'center'},
  pupille: {width: 6, height: 6, borderRadius: 3, backgroundColor: COLORS.turquoiseTexte},
  barre: {position: 'absolute', width: 28, height: 2, backgroundColor: COLORS.turquoiseTexte, transform: [{rotate: '-35deg'}]},
  iconSlot: {marginRight: 10},
  input: {
    flex: 1,
    minHeight: SIZES.champ - 4,
    fontFamily: FONTS.texte,
    fontSize: SIZES.base,
    color: COLORS.texte,
    paddingVertical: 10,
  },
  error: {
    fontFamily: FONTS.texteMedium,
    fontSize: SIZES.petit,
    color: COLORS.erreur,
    marginTop: 5,
  },
});

export default TextField;
