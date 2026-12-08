import React, { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  DataTable,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Tile,
} from '@carbon/react';
import { useReactToPrint } from 'react-to-print';
import dayjs from 'dayjs';
import isBetween from 'dayjs/plugin/isBetween';
dayjs.extend(isBetween);
import {
  age,
  getPatientName,
  formatDate,
  useConfig,
  useLayoutType,
  useSession,
  ResponsiveWrapper,
  getCoreTranslation,
  OpenmrsDatePicker,
} from '@openmrs/esm-framework';
import usePanelData from '../individual-results-table-tablet/usePanelData';
import styles from './print-modal.scss';

function PrintModal({
  patientUuid,
  patient,
  closeDialog,
}: {
  patientUuid: string;
  patient: fhir.Patient;
  closeDialog: () => void;
}) {
  const { t } = useTranslation();
  const isTablet = useLayoutType() === 'tablet';
  const session = useSession();
  const { groupedObservations } = usePanelData(patientUuid);
  const printContainerRef = useRef(null);
  const [selectedFromDate, setSelectedFromDate] = useState(null);
  const [selectedToDate, setSelectedToDate] = useState(null);
  const { excludePatientIdentifierCodeTypes } = useConfig<{
    excludePatientIdentifierCodeTypes: {
      uuids: string[];
    };
  }>({
    externalModuleName: '@openmrs/esm-patient-banner-app',
  });
  const tableHeaders = [
    { key: 'testType', header: 'Test Type' },
    { key: 'date', header: 'Date' },
    { key: 'result', header: 'Result' },
    { key: 'normalRange', header: 'Reference Range' },
    { key: 'flag', header: 'Flag' },
  ];

  const handlePrint = useReactToPrint({
    content: () => printContainerRef.current,
  });

  const patientDetails = useMemo(() => {
    const getGender = (gender: string): string => {
      switch (gender) {
        case 'male':
          return getCoreTranslation('male');
        case 'female':
          return getCoreTranslation('female');
        case 'other':
          return getCoreTranslation('other');
        case 'unknown':
          return getCoreTranslation('unknown');
        default:
          return gender;
      }
    };

    const identifiers =
      patient?.identifier?.filter(
        (identifier) => !excludePatientIdentifierCodeTypes?.uuids.includes(identifier.type.coding[0].code),
      ) ?? [];

    return {
      name: patient ? getPatientName(patient) : '',
      age: age(patient?.birthDate),
      gender: getGender(patient?.gender),
      location: patient?.address?.[0].city,
      identifiers: identifiers?.length ? identifiers.map(({ value }) => value) : [],
    };
  }, [patient, excludePatientIdentifierCodeTypes?.uuids]);

  const testResults = useMemo(() => {
    if (selectedFromDate && selectedToDate) {
      const fromDate = dayjs(selectedFromDate).startOf('day');
      const toDate = dayjs(selectedToDate).startOf('day');

      return Object.values(groupedObservations)
        .flat()
        .filter((observation) => {
          const observationDate = dayjs(observation.effectiveDateTime).startOf('day');
          return observationDate.isValid() && observationDate.isBetween(fromDate, toDate, null, '[]');
        })
        .sort((a, b) => Date.parse(a.effectiveDateTime) - Date.parse(b.effectiveDateTime))
        .map((observation) => formatPanelForDisplay(observation));
    }
    return [];
  }, [groupedObservations, selectedFromDate, selectedToDate]);

  return (
    <>
      <ModalHeader closeModal={closeDialog} title={t('printTestResults', 'Print test results')} />
      <ModalBody className={styles.modalBody}>
        <ResponsiveWrapper>
          <div className={styles.datePickerContainers}>
            <OpenmrsDatePicker
              className={styles.datePicker}
              maxDate={new Date().toISOString()}
              onChange={setSelectedFromDate}
              value={selectedFromDate}
              labelText={t('startDate', 'Start date')}
              aria-required="true"
              data-testid="start-date-picker"
            />
            <OpenmrsDatePicker
              className={styles.datePicker}
              minDate={selectedFromDate}
              maxDate={new Date()}
              onChange={setSelectedToDate}
              value={selectedToDate}
              labelText={t('endDate', 'End date')}
            />
          </div>
        </ResponsiveWrapper>
        <div className={styles.printContainer} ref={printContainerRef}>
          <div className={styles.printPage}>
            <header className={styles.header}>
              <img className={styles.logo} src="/openmrs/spa/eron-logo.png" alt="Eron Medical Services" />
              <div className={styles.patientDetails}>
                <span className={styles.name}>{patientDetails?.name}</span>
                <span className={styles.patientInfo}>
                  {patientDetails?.gender}, {patientDetails?.age}, {patientDetails?.identifiers}{' '}
                </span>
              </div>
              <div className={styles.printedBy}>
                <strong>Lab Results by</strong>
                <span>{session.user.display}</span>
                <small>{formatDate(new Date(), { noToday: true })}</small>
              </div>
            </header>

            <div className={styles.subheader}>
              <h4>LABORATORY TEST REPORT</h4>
              <p className={styles.facilityName}>ERON MEDICAL SERVICES | ClinicHIS</p>
            </div>
          </div>

          {testResults?.length > 0 && (
            <DataTable
              rows={testResults}
              headers={tableHeaders}
              isSortable
              size={isTablet ? 'lg' : 'sm'}
              useZebraStyles
            >
              {({ rows, headers, getHeaderProps, getTableProps }) => (
                <TableContainer>
                  <Table className={styles.table} {...getTableProps()}>
                    <TableHead>
                      <TableRow>
                        {headers.map((header) => (
                          <TableHeader
                            className={styles.heading}
                            {...getHeaderProps({
                              header,
                            })}
                          >
                            {header.header}
                          </TableHeader>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {rows.map((row) => (
                        <TableRow key={row.id}>
                          {row.cells.map((cell) => (
                            <TableCell key={cell.id}>{cell.value?.content ?? cell.value}</TableCell>
                          ))}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </DataTable>
          )}

          {testResults.length > 0 && (
            <section className={styles.reportMeta}>
              <div><strong>Requested by:</strong> __________________________________</div>
              <div><strong>Report generated:</strong> {formatDate(new Date(), { noToday: true })}</div>
            </section>
          )}

          {testResults.length === 0 && (
            <div className={styles.tileContainer}>
              <Tile className={styles.tile}>
                <div className={styles.tileContent}>
                  <p className={styles.content}>
                    {t('noTestResultsWithinSpecifiedRange', 'No test results found within the specified range')}
                  </p>
                  <p className={styles.helper}>{t('checkFilters', 'Check the filters above')}</p>
                </div>
              </Tile>
            </div>
          )}
          <footer className={styles.reportFooter}>
            <div className={styles.authorisation}>
              <div><strong>Authorised by:</strong></div>
              <div className={styles.signatureLine}>Signature / Stamp</div>
            </div>
            <div className={styles.contactFooter}>
              <strong>ERON MEDICAL SERVICES</strong>
              <span>Powered by ClinicHIS</span>
              <span>Tel: 0775-874-454 | Email: tmkmart@gmail.com</span>
            </div>
          </footer>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button kind="secondary" onClick={closeDialog}>
          {t('cancel', 'Cancel')}
        </Button>
        <Button disabled={!testResults?.length} kind="primary" onClick={handlePrint}>
          {t('print', 'Print')}
        </Button>
      </ModalFooter>
    </>
  );
}

const formatPanelForDisplay = (panel) => {
  const unit = panel?.valueQuantity?.unit;
  const result = [panel.value, unit].filter(Boolean).join(' ');
  const flag = panel?.interpretation?.display ?? panel?.interpretation?.coding?.[0]?.code ?? '';

  return {
    id: panel.id,
    testType: panel.name,
    date: formatDate(new Date(panel.effectiveDateTime)),
    result,
    normalRange: panel?.meta?.range ?? '--',
    flag,
  };
};

export default PrintModal;
