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
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AccountBalanceServiceTest {

    @Mock
    private AccountRepository accountRepository;

    @Mock
    private ProcessedPaymentEventRepository processedPaymentEventRepository;

    @Test
    void debitsFromAccountAndCreditsToAccount() {
        Account from = new Account("FR001", new BigDecimal("1000.00"));
        Account to = new Account("FR002", new BigDecimal("500.00"));

        when(processedPaymentEventRepository.existsById(1L)).thenReturn(false);
        when(accountRepository.findById(1L)).thenReturn(Optional.of(from));
        when(accountRepository.findById(2L)).thenReturn(Optional.of(to));

        AccountBalanceService service = new AccountBalanceService(accountRepository, processedPaymentEventRepository);
        service.applyPayment(1L, 1L, 2L, new BigDecimal("250.00"));

        assertThat(from.getBalance()).isEqualByComparingTo("750.00");
        assertThat(to.getBalance()).isEqualByComparingTo("750.00");

        ArgumentCaptor<Account> savedAccounts = ArgumentCaptor.forClass(Account.class);
        verify(accountRepository, org.mockito.Mockito.times(2)).save(savedAccounts.capture());
        verify(processedPaymentEventRepository).save(any(ProcessedPaymentEvent.class));
    }

    @Test
    void throwsWhenAccountUnknown() {
        when(processedPaymentEventRepository.existsById(1L)).thenReturn(false);
        when(accountRepository.findById(eq(99L))).thenReturn(Optional.empty());

        AccountBalanceService service = new AccountBalanceService(accountRepository, processedPaymentEventRepository);

        org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class,
                () -> service.applyPayment(1L, 99L, 2L, new BigDecimal("10.00")));
    }

    @Test
    void ignoresDuplicatePaymentEvent() {
        when(processedPaymentEventRepository.existsById(1L)).thenReturn(true);

        AccountBalanceService service = new AccountBalanceService(accountRepository, processedPaymentEventRepository);
        service.applyPayment(1L, 1L, 2L, new BigDecimal("250.00"));

        verify(accountRepository, org.mockito.Mockito.never()).findById(org.mockito.ArgumentMatchers.anyLong());
        verify(accountRepository, org.mockito.Mockito.never()).save(org.mockito.ArgumentMatchers.any());
        verify(processedPaymentEventRepository, org.mockito.Mockito.never()).save(any(ProcessedPaymentEvent.class));
    }
}
