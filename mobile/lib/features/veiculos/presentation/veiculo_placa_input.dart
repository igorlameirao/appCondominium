import 'package:flutter/services.dart';

/// Converte a placa para maiúsculas durante digitação e colagem.
class PlacaMaiusculaFormatter extends TextInputFormatter {
  const PlacaMaiusculaFormatter();

  @override
  TextEditingValue formatEditUpdate(
    TextEditingValue oldValue,
    TextEditingValue newValue,
  ) {
    final texto = newValue.text.toUpperCase();
    if (texto == newValue.text) return newValue;
    return newValue.copyWith(
      text: texto,
      composing: TextRange.empty,
    );
  }
}

const kPlacaInputFormatters = <TextInputFormatter>[
  PlacaMaiusculaFormatter(),
];
