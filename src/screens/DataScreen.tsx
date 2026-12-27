import {Page, ScrollView, TextColor, TextStyle, TextView} from '@wearables-ui-toolkit/mrbd';

declare const __VERSION__: string;

export function DataScreen() {
  return (
    <Page headerText="Dati campo" enableSystemBarInset={false}>
      <ScrollView insetForHeader tabIndex={0} ariaLabel="Dati del campo">
        <div className="content-inset">
          <TextView as="p" textStyle={TextStyle.BODY2}>Mappa: © OpenStreetMap contributors, licenza ODbL. openstreetmap.org/copyright</TextView>
          <TextView as="p" textStyle={TextStyle.BODY2}>Alberi: Global Canopy Height, Meta e World Resources Institute, CC BY 4.0. Pendenze, tipo di alberi e canne sono illustrativi.</TextView>
          <TextView as="p" textStyle={TextStyle.BODY2}>Lunghezze e indici: Hole19 e GolfPass. Non è lo score ufficiale del circolo.</TextView>
          <TextView as="p" textStyle={TextStyle.BODY2} textColor={TextColor.SECONDARY}>La posizione resta sugli occhiali.</TextView>
          <TextView as="p" textStyle={TextStyle.BODY2} textColor={TextColor.SECONDARY}>{`Versione ${__VERSION__}`}</TextView>
        </div>
      </ScrollView>
    </Page>
  );
}
