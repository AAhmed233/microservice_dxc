package com.dxc.banking.accounts;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AccountBalanceServiceTest {

    @Mock
    private AccountRepository accountRepository;

    @Mock
    private ProcessedPaymentEventRepository processedPaymentEventRepository;

    @Mock
    private PaymentFailedEventPublisher paymentFailedEventPublisher;

    @Test
    void debitsFromAccountAndCreditsToAccount() {
        Account from = new Account("FR001", new BigDecimal("1000.00"));
        Account to = new Account("FR002", new BigDecimal("500.00"));

        when(processedPaymentEventRepository.existsById(1L)).thenReturn(false);
        when(accountRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(from));
        when(accountRepository.findByIdForUpdate(2L)).thenReturn(Optional.of(to));

        AccountBalanceService service = new AccountBalanceService(accountRepository, processedPaymentEventRepository,
                paymentFailedEventPublisher);
        service.applyPayment(1L, 1L, 2L, new BigDecimal("250.00"));

        assertThat(from.getBalance()).isEqualByComparingTo("750.00");
        assertThat(to.getBalance()).isEqualByComparingTo("750.00");

        ArgumentCaptor<Account> savedAccounts = ArgumentCaptor.forClass(Account.class);
        verify(accountRepository, times(2)).save(savedAccounts.capture());
        verify(processedPaymentEventRepository).save(any(ProcessedPaymentEvent.class));
    }

    @Test
    void throwsWhenAccountUnknown() {
        // Le verrouillage se fait dans un ordre CONSTANT (id croissant) : avec
        // fromAccountId=99 et toAccountId=2, le compte 2 (connu) est verrouille
        // en premier, puis le compte 99 (inconnu) declenche l'exception.
        when(processedPaymentEventRepository.existsById(1L)).thenReturn(false);
        when(accountRepository.findByIdForUpdate(eq(2L)))
                .thenReturn(Optional.of(new Account("FR002", new BigDecimal("500.00"))));
        when(accountRepository.findByIdForUpdate(eq(99L))).thenReturn(Optional.empty());

        AccountBalanceService service = new AccountBalanceService(accountRepository, processedPaymentEventRepository,
                paymentFailedEventPublisher);

        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class,
                () -> service.applyPayment(1L, 99L, 2L, new BigDecimal("10.00")));
    }

    @Test
    void ignoresDuplicatePaymentEvent() {
        when(processedPaymentEventRepository.existsById(1L)).thenReturn(true);

        AccountBalanceService service = new AccountBalanceService(accountRepository, processedPaymentEventRepository,
                paymentFailedEventPublisher);
        service.applyPayment(1L, 1L, 2L, new BigDecimal("250.00"));

        verify(accountRepository, never()).findByIdForUpdate(anyLong());
        verify(accountRepository, never()).save(any());
        verify(processedPaymentEventRepository, never()).save(any(ProcessedPaymentEvent.class));
    }

    @Test
    void rejectsWhenInsufficientFunds() {
        Account from = new Account("FR001", new BigDecimal("10.00"));
        Account to = new Account("FR002", new BigDecimal("500.00"));

        when(processedPaymentEventRepository.existsById(1L)).thenReturn(false);
        when(accountRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(from));
        when(accountRepository.findByIdForUpdate(2L)).thenReturn(Optional.of(to));

        AccountBalanceService service = new AccountBalanceService(accountRepository, processedPaymentEventRepository,
                paymentFailedEventPublisher);
        service.applyPayment(1L, 1L, 2L, new BigDecimal("250.00"));

        // Aucun mouvement d'argent : le solde source est insuffisant.
        assertThat(from.getBalance()).isEqualByComparingTo("10.00");
        assertThat(to.getBalance()).isEqualByComparingTo("500.00");
        verify(accountRepository, never()).save(any());
        // L'evenement est tout de meme marque traite : pas de nouvelle tentative
        // infinie sur un solde qui restera insuffisant.
        verify(processedPaymentEventRepository).save(any(ProcessedPaymentEvent.class));
        // payments-service doit etre informe pour corriger le statut du paiement
        // (sinon il reste indument marque SENT malgre le rejet).
        verify(paymentFailedEventPublisher).publishPaymentFailed(eq(1L), any());
    }
}
